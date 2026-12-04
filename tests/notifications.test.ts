import { createBullPublisher } from '../src/queues/notification.queue';
import {
  processNotification,
  requeuePending,
} from '../src/services/notification.service';
import {
  DeliverNotification,
  NotificationPayload,
  NotificationPublisher,
  WorkerHandle,
} from '../src/interfaces';
import { startNotificationWorker } from '../src/workers/notification.worker';
import {
  api,
  count,
  createTestQueueName,
  eventBody,
  IngestData,
  resetData,
  sendEvents,
  startTestApp,
  TestContext,
  waitFor,
} from './helpers';

interface NotificationRow {
  status: string;
  attempts: number;
  last_error: string | null;
}

describe('notification processing', () => {
  let ctx: TestContext;
  let worker: WorkerHandle | null = null;

  beforeAll(async () => {
    ctx = await startTestApp('notifications');
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetData(ctx.pool);
    await ctx.publisher.reset();
  });

  afterEach(async () => {
    if (worker) await worker.close();
    worker = null;
  });

  function startWorker(deliver: DeliverNotification): WorkerHandle {
    worker = startNotificationWorker({
      sequelize: ctx.sequelize,
      publisher: ctx.publisher,
      deliver,
      queueName: ctx.queueName,
      sweepIntervalMs: 60000,
    });
    return worker;
  }

  async function createIncident(prefix: string): Promise<string> {
    const responses = await sendEvents(ctx.baseUrl, 5, prefix);
    return responses[4].body.data.incidentsCreated[0];
  }

  async function notificationFor(incidentId: string): Promise<NotificationRow> {
    const result = await ctx.pool.query<NotificationRow>(
      'SELECT status, attempts, last_error FROM notifications WHERE incident_id = $1',
      [incidentId],
    );
    return result.rows[0];
  }

  const isSent = (incidentId: string) => async (): Promise<boolean> =>
    (await notificationFor(incidentId)).status === 'SENT';

  it('queues a pending notification when an incident is created, without waiting for delivery', async () => {
    const incidentId = await createIncident('queued');

    const row = await notificationFor(incidentId);

    expect(row.status).toBe('PENDING');
    expect(
      await count(ctx.pool, 'SELECT COUNT(*) AS count FROM notifications'),
    ).toBe(1);
  });

  it('delivers the notification through the worker exactly once', async () => {
    const delivered: NotificationPayload[] = [];
    const incidentId = await createIncident('deliver');

    startWorker(async payload => {
      delivered.push(payload);
    });
    await waitFor(isSent(incidentId));

    expect(delivered).toHaveLength(1);
    expect(delivered[0].incidentId).toBe(incidentId);
    expect(delivered[0].severity).toBe('CRITICAL');
  });

  it('retries a failing delivery and ends with a single delivered notification', async () => {
    let calls = 0;
    const delivered: string[] = [];
    const incidentId = await createIncident('retry');

    startWorker(async payload => {
      calls += 1;
      if (calls <= 2) throw new Error('provider unavailable');
      delivered.push(payload.incidentId);
    });
    await waitFor(isSent(incidentId));

    const row = await notificationFor(incidentId);
    expect(calls).toBe(3);
    expect(delivered).toEqual([incidentId]);
    expect(row.attempts).toBe(3);
    expect(row.last_error).toBeNull();
  });

  it('records the error while a delivery keeps failing', async () => {
    const incidentId = await createIncident('failing');

    startWorker(async () => {
      throw new Error('provider unavailable');
    });
    await waitFor(
      async () => (await notificationFor(incidentId)).attempts >= 2,
    );

    const row = await notificationFor(incidentId);
    expect(row.status).toBe('PENDING');
    expect(row.last_error).toBe('provider unavailable');
  });

  it('does not repeat the side effect when the same notification is processed again', async () => {
    const incidentId = await createIncident('twice');
    let calls = 0;
    const deliver: DeliverNotification = async () => {
      calls += 1;
    };

    const first = await processNotification(ctx.sequelize, incidentId, deliver);
    const second = await processNotification(
      ctx.sequelize,
      incidentId,
      deliver,
    );

    expect(first).toBe('sent');
    expect(second).toBe('already_sent');
    expect(calls).toBe(1);
  });

  it('does not deliver twice when two workers process the same incident at once', async () => {
    const incidentId = await createIncident('race');
    let calls = 0;
    const deliver: DeliverNotification = async () => {
      calls += 1;
      await new Promise(resolve => setTimeout(resolve, 50));
    };

    const outcomes = await Promise.all([
      processNotification(ctx.sequelize, incidentId, deliver),
      processNotification(ctx.sequelize, incidentId, deliver),
    ]);

    expect(calls).toBe(1);
    expect([...outcomes].sort()).toEqual(['already_sent', 'sent']);
  });

  it('delivers pending notifications after a worker restart', async () => {
    const incidentId = await createIncident('restart');
    const firstRun = startWorker(async () => {
      throw new Error('worker is shutting down');
    });
    await waitFor(
      async () => (await notificationFor(incidentId)).attempts >= 1,
    );
    await firstRun.close();
    worker = null;

    const delivered: string[] = [];
    startWorker(async payload => {
      delivered.push(payload.incidentId);
    });
    await waitFor(isSent(incidentId));

    expect(delivered).toEqual([incidentId]);
  });

  it('delivers a notification that was queued while no worker was running', async () => {
    const incidentId = await createIncident('offline');
    expect((await notificationFor(incidentId)).status).toBe('PENDING');

    const delivered: string[] = [];
    startWorker(async payload => {
      delivered.push(payload.incidentId);
    });
    await waitFor(isSent(incidentId));

    expect(delivered).toEqual([incidentId]);
  });

  describe('when Redis is unavailable', () => {
    let brokenCtx: TestContext;
    const brokenPublisher: NotificationPublisher = {
      publish: async () => {
        throw new Error('Redis is not reachable');
      },
      close: async () => undefined,
      reset: async () => undefined,
    };

    beforeAll(async () => {
      brokenCtx = await startTestApp('notifications-broken', brokenPublisher);
    });

    afterAll(async () => {
      await brokenCtx.close();
    });

    it('still stores the events and the incident and keeps the notification pending', async () => {
      let created = 0;
      for (let index = 1; index <= 5; index += 1) {
        const response = await api<IngestData>(
          brokenCtx.baseUrl,
          'POST',
          '/events',
          eventBody({ eventId: `broken-${index}` }),
        );
        expect(response.status).toBe(201);
        created += response.body.data.incidentsCreated.length;
      }

      expect(created).toBe(1);
      expect(
        await count(brokenCtx.pool, 'SELECT COUNT(*) AS count FROM events'),
      ).toBe(5);
      expect(
        await count(brokenCtx.pool, 'SELECT COUNT(*) AS count FROM incidents'),
      ).toBe(1);
      expect(
        await count(
          brokenCtx.pool,
          `SELECT COUNT(*) AS count FROM notifications WHERE status = 'PENDING'`,
        ),
      ).toBe(1);
    });

    it('delivers the pending notification once the sweeper can reach the queue again', async () => {
      for (let index = 1; index <= 5; index += 1) {
        await api<IngestData>(
          brokenCtx.baseUrl,
          'POST',
          '/events',
          eventBody({ eventId: `recover-${index}` }),
        );
      }
      expect(
        await count(
          brokenCtx.pool,
          `SELECT COUNT(*) AS count FROM notifications WHERE status = 'PENDING'`,
        ),
      ).toBe(1);

      const workingPublisher = createBullPublisher({
        name: createTestQueueName('recovered'),
        attempts: 5,
        backoffMs: 50,
      });
      await workingPublisher.reset();
      const delivered: string[] = [];
      const recovered = startNotificationWorker({
        sequelize: brokenCtx.sequelize,
        publisher: workingPublisher,
        deliver: async payload => {
          delivered.push(payload.incidentId);
        },
        queueName: createTestQueueName('recovered'),
        sweepIntervalMs: 60000,
      });

      try {
        await requeuePending(workingPublisher);
        await waitFor(
          async () =>
            (await count(
              brokenCtx.pool,
              `SELECT COUNT(*) AS count FROM notifications WHERE status = 'SENT'`,
            )) === 1,
        );

        expect(delivered).toHaveLength(1);
      } finally {
        await recovered.close();
        await workingPublisher.reset();
        await workingPublisher.close();
      }
    });
  });
});
