import {
  api,
  count,
  eventBody,
  IngestData,
  resetData,
  startTestApp,
  TestContext,
} from './helpers';

describe('concurrent event processing', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestApp('concurrency');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
  });

  const sendInParallel = (
    total: number,
    prefix: string,
    service = 'payment-service',
    eventType = 'PAYMENT_FAILURE',
  ): Promise<Array<{ status: number; created: number }>> =>
    Promise.all(
      Array.from({ length: total }, async (_unused, index) => {
        const response = await api<IngestData>(
          ctx.baseUrl,
          'POST',
          '/events',
          eventBody({ eventId: `${prefix}-${index}`, service, eventType }),
        );
        return {
          status: response.status,
          created: response.body.data.incidentsCreated.length,
        };
      }),
    );

  it('creates exactly one active incident when twelve events arrive at the same time', async () => {
    const results = await sendInParallel(12, 'burst');

    expect(results.every(result => result.status === 201)).toBe(true);
    expect(results.reduce((sum, result) => sum + result.created, 0)).toBe(1);
    expect(
      await count(
        ctx.pool,
        `SELECT COUNT(*) AS count FROM incidents WHERE status <> 'RESOLVED'`,
      ),
    ).toBe(1);
    expect(await count(ctx.pool, 'SELECT COUNT(*) AS count FROM events')).toBe(
      12,
    );
  });

  it('creates exactly one notification for the incident', async () => {
    await sendInParallel(15, 'notify');

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM notifications'),
    ).toBe(1);
  });

  it('does not create an incident when only four events arrive at the same time', async () => {
    await sendInParallel(4, 'small');

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(0);
  });

  it('keeps one active incident per service when several services fail together', async () => {
    await Promise.all([
      sendInParallel(8, 'pay'),
      sendInParallel(12, 'login', 'authentication-service', 'LOGIN_FAILURE'),
      sendInParallel(7, 'latency', 'api-service', 'HIGH_LATENCY'),
    ]);

    const perService = await ctx.pool.query<{ service: string; count: string }>(
      `SELECT service, COUNT(*) AS count FROM incidents WHERE status <> 'RESOLVED' GROUP BY service ORDER BY service`,
    );
    expect(
      perService.rows.map(row => [row.service, Number(row.count)]),
    ).toEqual([
      ['api-service', 1],
      ['authentication-service', 1],
      ['payment-service', 1],
    ]);
  });

  it('allows only one new incident when many events arrive right after a resolve', async () => {
    await sendInParallel(6, 'first');
    const incident = await ctx.pool.query<{ id: string }>(
      'SELECT id FROM incidents',
    );
    await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${incident.rows[0].id}/resolve`,
    );

    await sendInParallel(12, 'second');

    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
    ).toBe(2);
    expect(
      await count(
        ctx.pool,
        `SELECT COUNT(*) AS count FROM incidents WHERE status <> 'RESOLVED'`,
      ),
    ).toBe(1);
  });

  it('keeps every repeated evaluation from adding active incidents', async () => {
    for (let round = 0; round < 3; round += 1) {
      await sendInParallel(10, `round-${round}`);
    }

    expect(
      await count(
        ctx.pool,
        `SELECT COUNT(*) AS count FROM incidents WHERE status <> 'RESOLVED'`,
      ),
    ).toBe(1);
  });

  it('refuses a second active incident at the database level', async () => {
    await sendInParallel(5, 'guard');
    const existing = await ctx.pool.query<{ rule_id: string }>(
      'SELECT rule_id FROM incidents',
    );

    await expect(
      ctx.pool.query(
        `INSERT INTO incidents (rule_id, service, severity) VALUES ($1, 'payment-service', 'CRITICAL')`,
        [existing.rows[0].rule_id],
      ),
    ).rejects.toMatchObject({ name: 'SequelizeUniqueConstraintError' });
  });
});
