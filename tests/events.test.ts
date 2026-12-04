import {
  api,
  count,
  eventBody,
  IngestData,
  resetData,
  startTestApp,
  TestContext,
} from './helpers';

describe('event ingestion', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestApp('events');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
  });

  it('stores a valid event and returns 201', async () => {
    const response = await api<IngestData>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'evt-10001' }),
    );

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      eventId: 'evt-10001',
      incidentsCreated: [],
    });

    const stored = await ctx.pool.query<{
      service: string;
      metadata: Record<string, unknown>;
    }>(
      'SELECT service, event_type, severity, metadata FROM events WHERE event_id = $1',
      ['evt-10001'],
    );
    expect(stored.rowCount).toBe(1);
    expect(stored.rows[0].service).toBe('payment-service');
    expect(stored.rows[0].metadata).toEqual({ gateway: 'example-gateway' });
  });

  it('rejects an event without an eventId', async () => {
    const response = await api<unknown>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody(),
    );

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
    expect(response.body.error?.details?.[0].field).toBe('eventId');
  });

  it('rejects a payload with missing fields', async () => {
    const response = await api<unknown>(ctx.baseUrl, 'POST', '/events', {
      service: 'payment-service',
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
    const fields =
      response.body.error?.details?.map(detail => detail.field) ?? [];
    expect(fields).toEqual(
      expect.arrayContaining(['eventType', 'severity', 'message']),
    );
  });

  it('rejects an unknown severity', async () => {
    const response = await api<unknown>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'evt-bad-severity', severity: 'BANANA' }),
    );

    expect(response.status).toBe(400);
    expect(response.body.error?.details?.[0].field).toBe('severity');
  });

  it('rejects an invalid timestamp', async () => {
    const response = await api<unknown>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'evt-bad-time', occurredAt: 'yesterday' }),
    );

    expect(response.status).toBe(400);
    expect(response.body.error?.details?.[0].field).toBe('occurredAt');
  });

  it('rejects a body that is not valid JSON', async () => {
    const response = await fetch(`${ctx.baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{ not json',
    });

    expect(response.status).toBe(400);
  });

  it('returns 404 for unknown routes', async () => {
    const response = await api<unknown>(ctx.baseUrl, 'GET', '/nothing-here');

    expect(response.status).toBe(404);
    expect(response.body.error?.code).toBe('NOT_FOUND');
  });

  it('rejects the same event sent again with 409 and stores it once', async () => {
    const first = await api<IngestData>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'evt-dup' }),
    );
    const second = await api<IngestData>(
      ctx.baseUrl,
      'POST',
      '/events',
      eventBody({ eventId: 'evt-dup' }),
    );

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.success).toBe(false);
    expect(second.body.error?.code).toBe('EVENT_ALREADY_EXISTS');
    expect(
      await count(
        ctx.pool,
        `SELECT COUNT(*) AS count FROM events WHERE event_id = 'evt-dup'`,
      ),
    ).toBe(1);
  });

  it('counts the same event only once when it is sent five times', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await api<IngestData>(
        ctx.baseUrl,
        'POST',
        '/events',
        eventBody({ eventId: 'evt-five' }),
      );
    }

    expect(await count(ctx.pool, 'SELECT COUNT(*) AS count FROM events')).toBe(
      1,
    );
    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(0);
  });

  it('counts the same event only once when five copies arrive at the same time', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        api<IngestData>(
          ctx.baseUrl,
          'POST',
          '/events',
          eventBody({ eventId: 'evt-parallel' }),
        ),
      ),
    );

    expect(responses.filter(response => response.status === 201)).toHaveLength(
      1,
    );
    expect(responses.filter(response => response.status === 409)).toHaveLength(
      4,
    );
    expect(await count(ctx.pool, 'SELECT COUNT(*) AS count FROM events')).toBe(
      1,
    );
  });

  it('does not let duplicates inflate the rule count', async () => {
    for (let index = 1; index <= 4; index += 1) {
      await api<IngestData>(
        ctx.baseUrl,
        'POST',
        '/events',
        eventBody({ eventId: `evt-${index}` }),
      );
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await api<IngestData>(
        ctx.baseUrl,
        'POST',
        '/events',
        eventBody({ eventId: 'evt-1' }),
      );
    }

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(0);
  });
});
