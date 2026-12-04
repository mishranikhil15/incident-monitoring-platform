import {
  api,
  count,
  resetData,
  sendEvents,
  startTestApp,
  TestContext,
} from './helpers';

interface RuleData {
  id: string;
  service: string;
  eventType: string;
  thresholdCount: number;
  windowSeconds: number;
  severity: string;
  enabled: boolean;
}

describe('rule management', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestApp('rules');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
  });

  it('has the three initial rules from the database', async () => {
    const response = await api<RuleData[]>(ctx.baseUrl, 'GET', '/rules');

    expect(response.status).toBe(200);
    const summary = response.body.data.map(
      rule =>
        `${rule.service}:${rule.eventType}:${rule.thresholdCount}:${rule.windowSeconds}:${rule.severity}`,
    );
    expect(summary).toEqual(
      expect.arrayContaining([
        'payment-service:PAYMENT_FAILURE:5:60:CRITICAL',
        'authentication-service:LOGIN_FAILURE:10:60:HIGH',
        'api-service:HIGH_LATENCY:5:60:WARNING',
      ]),
    );
  });

  it('creates a rule', async () => {
    const response = await api<RuleData>(ctx.baseUrl, 'POST', '/rules', {
      service: 'search-service',
      eventType: 'TIMEOUT',
      thresholdCount: 3,
      windowSeconds: 30,
      severity: 'HIGH',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.enabled).toBe(true);
    expect(response.body.data.thresholdCount).toBe(3);
  });

  it('rejects an invalid rule', async () => {
    const response = await api<unknown>(ctx.baseUrl, 'POST', '/rules', {
      service: 'search-service',
      eventType: 'TIMEOUT',
      thresholdCount: 0,
      windowSeconds: -5,
      severity: 'HIGH',
    });

    expect(response.status).toBe(400);
    const fields =
      response.body.error?.details?.map(detail => detail.field) ?? [];
    expect(fields).toEqual(
      expect.arrayContaining(['thresholdCount', 'windowSeconds']),
    );
  });

  it('rejects a second rule for the same service and event type', async () => {
    const response = await api<unknown>(ctx.baseUrl, 'POST', '/rules', {
      service: 'payment-service',
      eventType: 'PAYMENT_FAILURE',
      thresholdCount: 2,
      windowSeconds: 10,
      severity: 'HIGH',
    });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('RULE_ALREADY_EXISTS');
  });

  it('updates a rule with PATCH', async () => {
    const rules = await api<RuleData[]>(ctx.baseUrl, 'GET', '/rules');
    const target = rules.body.data.find(
      rule => rule.service === 'payment-service',
    );

    const response = await api<RuleData>(
      ctx.baseUrl,
      'PATCH',
      `/rules/${target?.id}`,
      { thresholdCount: 2, enabled: false },
    );

    expect(response.status).toBe(200);
    expect(response.body.data.thresholdCount).toBe(2);
    expect(response.body.data.enabled).toBe(false);
    expect(response.body.data.windowSeconds).toBe(60);
  });

  it('returns 404 when patching a rule that does not exist', async () => {
    const response = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      '/rules/999999999',
      { enabled: false },
    );

    expect(response.status).toBe(404);
  });

  it('rejects an empty PATCH body and a malformed id', async () => {
    const rules = await api<RuleData[]>(ctx.baseUrl, 'GET', '/rules');
    const empty = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/rules/${rules.body.data[0].id}`,
      {},
    );
    const badId = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      '/rules/not-a-number',
      { enabled: true },
    );

    expect(empty.status).toBe(400);
    expect(badId.status).toBe(400);
  });

  it('uses the stored rule values, so changing a rule changes the behaviour', async () => {
    const rules = await api<RuleData[]>(ctx.baseUrl, 'GET', '/rules');
    const target = rules.body.data.find(
      rule => rule.service === 'payment-service',
    );
    await api<RuleData>(ctx.baseUrl, 'PATCH', `/rules/${target?.id}`, {
      thresholdCount: 2,
    });

    await sendEvents(ctx.baseUrl, 2, 'lowered');

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(1);
  });

  it('does not create incidents for a disabled rule', async () => {
    const rules = await api<RuleData[]>(ctx.baseUrl, 'GET', '/rules');
    const target = rules.body.data.find(
      rule => rule.service === 'payment-service',
    );
    await api<RuleData>(ctx.baseUrl, 'PATCH', `/rules/${target?.id}`, {
      enabled: false,
    });

    await sendEvents(ctx.baseUrl, 8, 'disabled');

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(0);
  });
});
