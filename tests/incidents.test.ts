import {
  api,
  resetData,
  sendEvents,
  startTestApp,
  TestContext,
} from './helpers';

interface IncidentData {
  id: string;
  status: string;
  service: string;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  events?: unknown[];
}

interface IncidentList {
  items: IncidentData[];
  total: number;
  page: number;
  limit: number;
}

interface DashboardData {
  totalEvents: number;
  eventsBySeverity: Record<string, number>;
  activeIncidents: number;
  resolvedIncidents: number;
  mostFailingService: { service: string; eventCount: number } | null;
  recentIncidents: IncidentData[];
}

describe('incident management', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestApp('incidents');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
  });

  async function createIncident(prefix: string): Promise<string> {
    const responses = await sendEvents(ctx.baseUrl, 5, prefix);
    return responses[4].body.data.incidentsCreated[0];
  }

  it('acknowledges an open incident', async () => {
    const id = await createIncident('ack');

    const response = await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/acknowledge`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ACKNOWLEDGED');
    expect(response.body.data.acknowledgedAt).not.toBeNull();
    expect(response.body.data.resolvedAt).toBeNull();
  });

  it('resolves an open incident directly', async () => {
    const id = await createIncident('resolve-open');

    const response = await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/resolve`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('RESOLVED');
    expect(response.body.data.resolvedAt).not.toBeNull();
  });

  it('resolves an acknowledged incident and keeps both timestamps', async () => {
    const id = await createIncident('resolve-ack');
    await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/acknowledge`,
    );

    const response = await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/resolve`,
    );

    expect(response.body.data.status).toBe('RESOLVED');
    expect(response.body.data.acknowledgedAt).not.toBeNull();
    expect(response.body.data.resolvedAt).not.toBeNull();
  });

  it('does not allow acknowledging twice or acknowledging a resolved incident', async () => {
    const id = await createIncident('twice');
    await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/acknowledge`,
    );

    const again = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/acknowledge`,
    );
    await api<IncidentData>(ctx.baseUrl, 'PATCH', `/incidents/${id}/resolve`);
    const afterResolve = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/acknowledge`,
    );

    expect(again.status).toBe(409);
    expect(again.body.error?.code).toBe('INCIDENT_INVALID_STATE');
    expect(afterResolve.status).toBe(409);
  });

  it('does not allow resolving twice', async () => {
    const id = await createIncident('resolve-twice');
    await api<IncidentData>(ctx.baseUrl, 'PATCH', `/incidents/${id}/resolve`);

    const again = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${id}/resolve`,
    );

    expect(again.status).toBe(409);
  });

  it('returns 404 for an unknown incident and 400 for a malformed id', async () => {
    const missing = await api<unknown>(
      ctx.baseUrl,
      'GET',
      '/incidents/999999999',
    );
    const resolveMissing = await api<unknown>(
      ctx.baseUrl,
      'PATCH',
      '/incidents/999999999/resolve',
    );
    const malformed = await api<unknown>(ctx.baseUrl, 'GET', '/incidents/abc');

    expect(missing.status).toBe(404);
    expect(resolveMissing.status).toBe(404);
    expect(malformed.status).toBe(400);
  });

  it('lists incidents and filters by status and service', async () => {
    const first = await createIncident('list-one');
    await sendEvents(ctx.baseUrl, 5, 'list-two', {
      service: 'api-service',
      eventType: 'HIGH_LATENCY',
      severity: 'WARNING',
    });
    await api<IncidentData>(
      ctx.baseUrl,
      'PATCH',
      `/incidents/${first}/resolve`,
    );

    const all = await api<IncidentList>(ctx.baseUrl, 'GET', '/incidents');
    const open = await api<IncidentList>(
      ctx.baseUrl,
      'GET',
      '/incidents?status=OPEN',
    );
    const resolved = await api<IncidentList>(
      ctx.baseUrl,
      'GET',
      '/incidents?status=RESOLVED',
    );
    const byService = await api<IncidentList>(
      ctx.baseUrl,
      'GET',
      '/incidents?service=api-service',
    );
    const badFilter = await api<unknown>(
      ctx.baseUrl,
      'GET',
      '/incidents?status=NOPE',
    );

    expect(all.body.data.total).toBe(2);
    expect(open.body.data.items.map(item => item.service)).toEqual([
      'api-service',
    ]);
    expect(resolved.body.data.items.map(item => item.service)).toEqual([
      'payment-service',
    ]);
    expect(byService.body.data.total).toBe(1);
    expect(badFilter.status).toBe(400);
  });

  it('paginates the incident list', async () => {
    await createIncident('page-one');
    await sendEvents(ctx.baseUrl, 5, 'page-two', {
      service: 'api-service',
      eventType: 'HIGH_LATENCY',
      severity: 'WARNING',
    });

    const first = await api<IncidentList>(
      ctx.baseUrl,
      'GET',
      '/incidents?limit=1&page=1',
    );
    const second = await api<IncidentList>(
      ctx.baseUrl,
      'GET',
      '/incidents?limit=1&page=2',
    );

    expect(first.body.data.items).toHaveLength(1);
    expect(second.body.data.items).toHaveLength(1);
    expect(first.body.data.items[0].id).not.toBe(second.body.data.items[0].id);
    expect(first.body.data.total).toBe(2);
  });

  it('returns the dashboard statistics', async () => {
    const id = await createIncident('stats-pay');
    await sendEvents(ctx.baseUrl, 5, 'stats-api', {
      service: 'api-service',
      eventType: 'HIGH_LATENCY',
      severity: 'WARNING',
    });
    await sendEvents(ctx.baseUrl, 2, 'stats-extra', {
      service: 'api-service',
      eventType: 'HIGH_LATENCY',
      severity: 'WARNING',
    });
    await api<IncidentData>(ctx.baseUrl, 'PATCH', `/incidents/${id}/resolve`);

    const response = await api<DashboardData>(
      ctx.baseUrl,
      'GET',
      '/dashboard/stats',
    );

    expect(response.status).toBe(200);
    expect(response.body.data.totalEvents).toBe(12);
    expect(response.body.data.eventsBySeverity).toEqual({
      INFO: 0,
      WARNING: 7,
      HIGH: 0,
      CRITICAL: 5,
    });
    expect(response.body.data.activeIncidents).toBe(1);
    expect(response.body.data.resolvedIncidents).toBe(1);
    expect(response.body.data.mostFailingService).toEqual({
      service: 'api-service',
      eventCount: 7,
    });
    expect(response.body.data.recentIncidents).toHaveLength(2);
  });

  it('returns empty dashboard statistics when nothing has happened', async () => {
    const response = await api<DashboardData>(
      ctx.baseUrl,
      'GET',
      '/dashboard/stats',
    );

    expect(response.body.data.totalEvents).toBe(0);
    expect(response.body.data.mostFailingService).toBeNull();
    expect(response.body.data.recentIncidents).toEqual([]);
  });
});
