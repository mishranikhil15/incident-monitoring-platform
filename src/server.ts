import { createApp } from './app';
import { config } from './config/env';
import { createSequelize } from './db/sequelize';
import { WorkerHandle } from './interfaces';
import { createBullPublisher } from './queues/notification.queue';
import { logDelivery } from './services/notification.service';
import { errorMessage, logger } from './utils/logger';
import { startNotificationWorker } from './workers/notification.worker';

async function main(): Promise<void> {
  const sequelize = createSequelize();
  await sequelize.authenticate();

  const publisher = createBullPublisher();
  const app = createApp({ sequelize, publisher });

  let worker: WorkerHandle | null = null;
  if (config.runWorker) {
    worker = startNotificationWorker({
      sequelize,
      publisher,
      deliver: logDelivery,
      queueName: config.queue.name,
      sweepIntervalMs: config.queue.sweepIntervalMs,
    });
  }

  const server = app.listen(config.port, () => {
    logger.info('API listening', {
      port: config.port,
      worker: config.runWorker,
    });
  });

  const shutdown = (): void => {
    server.close(async () => {
      if (worker) await worker.close();
      await publisher.close();
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  logger.error('Could not start the API', { error: errorMessage(error) });
  process.exit(1);
});
