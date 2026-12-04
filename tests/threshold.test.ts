import {
  api,
  count,
  eventBody,
  IngestData,
  resetData,
  sendEvents,
  startTestApp,
  TestContext,
} from './helpers';

interface IncidentData {
  id: string;
  service: string;
  severity: string;
  status: string;
  rule: { service: string; eventType: string };
  events: Array<{ eventId: string }>;
}

describe('rule threshold evaluation', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestApp('threshold');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
  });

  const incidentCount = (): Promise<number> =>
    count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents');

  it('does not create an incident for four events', async () => {
    await sendEvents(ctx.baseUrl, 4, 'four');

    expect(await incidentCount()).toBe(0);
  });

  it('creates an incident on the fifth event within the window', async () => {
    const responses = await sendEvents(ctx.baseUrl, 5, 'five');

    expect(responses[3].body.data.incidentsCreated).toHaveLength(0);
    expect(responses[4].body.data.incidentsCreated).toHaveLength(1);
    expect(await incidentCount()).toBe(1);
  });

  it('links the triggering events, rule, service and severity to the incident', async () => {
    const responses = await sendEvents(ctx.baseUrl, 5, 'linked');
    const incidentId = responses[4].body.data.incidentsCreated[0];

    const detail = await api<IncidentData>(
      ctx.baseUrl,
      'GET',
      `/incidents/${incidentId}`,
    );

    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe('OPEN');
    expect(detail.body.data.severity).toBe('CRITICAL');
    expect(detail.body.data.service).toBe('payment-service');
    expect(detail.body.data.rule.eventType).toBe('PAYMENT_FAILURE');
    expect(detail.body.data.events.map(event => event.eventId).sort()).toEqual([
      'linked-1',
      'linked-2',
      'linked-3',
      'linked-4',
      'linked-5',
    ]);
  });

  it('ignores events that fall outside the time window', async () => {
    const old = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    for (let index = 1; index <= 4; index += 1) {
      await api<IngestData>(
        ctx.baseUrl,
        'POST',
        '/events',
        eventBody({ eventId: `old-${index}`, occurredAt: old }),
      );
    }
    await api<IngestData>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'fresh-1' }),
    );

    expect(await incidentCount()).toBe(0);
  });

  it('only counts events of the matching service and event type', async () => {
    await sendEvents(ctx.baseUrl, 3, 'pay');
    await sendEvents(ctx.baseUrl, 3, 'other-service', {
      service: 'api-service',
    });
    await sendEvents(ctx.baseUrl, 3, 'other-type', {
      eventType: 'REFUND_FAILURE',
    });

    expect(await incidentCount()).toBe(0);
  });

  it('uses the login failure rule of ten events', async () => {
    const login = {
      service: 'authentication-service',
      eventType: 'LOGIN_FAILURE',
      severity: 'HIGH',
    };
    await sendEvents(ctx.baseUrl, 9, 'login', login);
    expect(await incidentCount()).toBe(0);

    const tenth = await api<IngestData>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ ...login, eventId: 'login-10' }),
    );

    expect(tenth.body.data.incidentsCreated).toHaveLength(1);
    const stored = await ctx.pool.query<{ severity: string }>(
      'SELECT severity FROM incidents',
    );
    expect(stored.rows[0].severity).toBe('HIGH');
  });

  it('uses the high latency rule with warning severity', async () => {
    await sendEvents(ctx.baseUrl, 5, 'latency', {
      service: 'api-service',
      eventType: 'HIGH_LATENCY',
      severity: 'WARNING',
    });

    const stored = await ctx.pool.query<{ severity: string }>(
      'SELECT severity FROM incidents',
    );
    expect(stored.rowCount).toBe(1);
    expect(stored.rows[0].severity).toBe('WARNING');
  });

  it('does not create another incident while one is active', async () => {
    await sendEvents(ctx.baseUrl, 5, 'first');
    await sendEvents(ctx.baseUrl, 10, 'more');

    expect(await incidentCount()).toBe(1);
  });

  it('does not create another incident while one is acknowledged', async () => {
    const responses = await sendEvents(ctx.baseUrl, 5, 'ack');
    await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${responses[4].body.data.incidentsCreated[0]}/acknowledge`,
    );

    await sendEvents(ctx.baseUrl, 6, 'after-ack');

    expect(await incidentCount()).toBe(1);
  });

  it('creates a new incident after the previous one is resolved', async () => {
    const first = await sendEvents(ctx.baseUrl, 5, 'round-one');
    await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${first[4].body.data.incidentsCreated[0]}/resolve`,
    );

    const second = await sendEvents(ctx.baseUrl, 5, 'round-two');

    expect(second[4].body.data.incidentsCreated).toHaveLength(1);
    expect(await incidentCount()).toBe(2);
    expect(
      await count(
        ctx.pool,
        `SELECT COUNT(*) AS count FROM incidents WHERE status <> 'RESOLVED'`,
      ),
    ).toBe(1);
  });
});
