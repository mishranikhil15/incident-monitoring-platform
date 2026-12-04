import { config } from './config/env';
import { createSequelize } from './db/sequelize';
import { createBullPublisher } from './queues/notification.queue';
import { logDelivery } from './services/notification.service';
import { errorMessage, logger } from './utils/logger';
import { startNotificationWorker } from './workers/notification.worker';

async function main(): Promise<void> {
  const sequelize = createSequelize();
  await sequelize.authenticate();

  const publisher = createBullPublisher();
  const worker = startNotificationWorker({
    sequelize,
    publisher,
    deliver: logDelivery,
    queueName: config.queue.name,
    sweepIntervalMs: config.queue.sweepIntervalMs,
  });

  logger.info('Notification worker started', { queue: config.queue.name });

  const shutdown = async (): Promise<void> => {
    await worker.close();
    await publisher.close();
    await sequelize.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch((error: unknown) => {
  logger.error('Could not start the worker', { error: errorMessage(error) });
  process.exit(1);
});
