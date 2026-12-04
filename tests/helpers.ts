import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { QueryTypes, Sequelize } from 'sequelize';
import { createApp } from '../src/app';
import { RuleModel } from '../src/db/models';
import { createSequelize } from '../src/db/sequelize';
import { createBullPublisher } from '../src/queues/notification.queue';
import { NotificationPublisher } from '../src/interfaces';

export interface TestDb {
  sequelize: Sequelize;
  query<T>(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number }>;
}

export interface TestContext {
  baseUrl: string;
  sequelize: Sequelize;
  pool: TestDb;
  publisher: NotificationPublisher;
  queueName: string;
  close(): Promise<void>;
}

export interface ApiResponse<T> {
  status: number;
  body: {
    success: boolean;
    message?: string;
    data: T;
    error?: {
      code: string;
      message: string;
      details?: Array<{ field: string; message: string }>;
    };
  };
}

const SEED_RULES = [
  {
    service: 'payment-service',
    eventType: 'PAYMENT_FAILURE',
    thresholdCount: 5,
    windowSeconds: 60,
    severity: 'CRITICAL' as const,
  },
  {
    service: 'authentication-service',
    eventType: 'LOGIN_FAILURE',
    thresholdCount: 10,
    windowSeconds: 60,
    severity: 'HIGH' as const,
  },
  {
    service: 'api-service',
    eventType: 'HIGH_LATENCY',
    thresholdCount: 5,
    windowSeconds: 60,
    severity: 'WARNING' as const,
  },
];

function createTestDb(sequelize: Sequelize): TestDb {
  return {
    sequelize,
    async query<T>(sql: string, values: unknown[] = []) {
      const rows = (await sequelize.query(sql, {
        bind: values as Array<string | number>,
        type: QueryTypes.SELECT,
      })) as T[];
      return { rows, rowCount: rows.length };
    },
  };
}

export function createTestQueueName(label: string): string {
  return `helicore-test-${label}-${process.pid}`;
}

export async function startTestApp(
  label: string,
  publisherOverride?: NotificationPublisher,
): Promise<TestContext> {
  const sequelize = createSequelize();
  await sequelize.authenticate();

  const queueName = createTestQueueName(label);
  const publisher =
    publisherOverride ??
    createBullPublisher({ name: queueName, attempts: 5, backoffMs: 50 });
  await publisher.reset();

  const app = createApp({ sequelize, publisher });
  const server: Server = await new Promise(resolve => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    sequelize,
    pool: createTestDb(sequelize),
    publisher,
    queueName,
    async close(): Promise<void> {
      await new Promise<void>(resolve => server.close(() => resolve()));
      await publisher.reset();
      await publisher.close();
      await sequelize.close();
    },
  };
}

export async function resetData(db: TestDb): Promise<void> {
  await db.sequelize.query(
    'TRUNCATE incident_events, notifications, incidents, events, rules RESTART IDENTITY CASCADE',
  );
  await RuleModel.bulkCreate(SEED_RULES);
}

export async function api<T>(
  baseUrl: string,
  method: string,
  route: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const response = await fetch(`${baseUrl}/api${route}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const parsed = (await response.json()) as ApiResponse<T>['body'];
  return { status: response.status, body: parsed };
}

export interface EventBodyOptions {
  eventId?: string;
  service?: string;
  eventType?: string;
  severity?: string;
  occurredAt?: string;
}

export function eventBody(
  options: EventBodyOptions = {},
): Record<string, unknown> {
  return {
    eventId: options.eventId,
    service: options.service ?? 'payment-service',
    eventType: options.eventType ?? 'PAYMENT_FAILURE',
    severity: options.severity ?? 'CRITICAL',
    message: 'Payment gateway request failed',
    metadata: { gateway: 'example-gateway' },
    occurredAt: options.occurredAt ?? new Date().toISOString(),
  };
}

export interface IngestData {
  eventId: string;
  incidentsCreated: string[];
}

export async function sendEvents(
  baseUrl: string,
  count: number,
  prefix: string,
  options: EventBodyOptions = {},
): Promise<ApiResponse<IngestData>[]> {
  const results: ApiResponse<IngestData>[] = [];
  for (let index = 1; index <= count; index += 1) {
    results.push(
      await api<IngestData>(
        baseUrl,
        'POST',
        '/events',
        eventBody({ ...options, eventId: `${prefix}-${index}` }),
      ),
    );
  }
  return results;
}

export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs = 10000,
  intervalMs = 50,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  throw new Error('Condition was not met in time');
}

export async function count(
  db: TestDb,
  sql: string,
  values: unknown[] = [],
): Promise<number> {
  const result = await db.query<{ count: string }>(sql, values);
  return Number(result.rows[0].count);
}
