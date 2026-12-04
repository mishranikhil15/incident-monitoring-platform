import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (Number.isNaN(value)) throw new Error(`${name} must be a number`);
  return value;
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: numberFromEnv('PORT', 3000),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: numberFromEnv('DB_PORT', 5432),
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME ?? 'helicore',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: numberFromEnv('REDIS_PORT', 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  queue: {
    name: process.env.QUEUE_NAME ?? 'incident-notifications',
    attempts: numberFromEnv('NOTIFICATION_ATTEMPTS', 5),
    backoffMs: numberFromEnv('NOTIFICATION_BACKOFF_MS', 1000),
    sweepIntervalMs: numberFromEnv('SWEEP_INTERVAL_MS', 15000),
  },
  runWorker: process.env.RUN_WORKER !== 'false',
};
