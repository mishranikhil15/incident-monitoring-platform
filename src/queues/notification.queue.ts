import { ConnectionOptions, Queue } from 'bullmq';
import { config } from '../config/env';
import {
  NOTIFICATION_JOB_ID_PREFIX,
  NOTIFICATION_JOB_NAME,
} from '../constants';
import {
  NotificationJobData,
  NotificationPublisher,
  QueueSettings,
} from '../interfaces';
import { errorMessage, logger } from '../utils/logger';

export function redisConnection(): ConnectionOptions {
  const { host, port, password } = config.redis;
  return { host, port, password };
}

// Puts notification jobs on the BullMQ queue (Redis).
export class BullNotificationPublisher implements NotificationPublisher {
  private readonly queue: Queue<NotificationJobData>;

  constructor(settings: QueueSettings) {
    this.queue = new Queue<NotificationJobData>(settings.name, {
      connection: { ...redisConnection(), enableOfflineQueue: false },
      defaultJobOptions: {
        attempts: settings.attempts,
        backoff: { type: 'exponential', delay: settings.backoffMs },
        removeOnComplete: true,
        removeOnFail: false,
      },
    });
    this.queue.on('error', error => {
      logger.warn('Queue connection error', { error: errorMessage(error) });
    });
  }

  // One job per incident: add it if missing, or retry it if it already failed.
  async publish(incidentId: string): Promise<void> {
    const jobId = `${NOTIFICATION_JOB_ID_PREFIX}${incidentId}`;
    const existing = await this.queue.getJob(jobId);

    if (!existing) {
      await this.queue.add(NOTIFICATION_JOB_NAME, { incidentId }, { jobId });
    } else if (await existing.isFailed()) {
      await existing.retry();
    }
  }

  async close(): Promise<void> {
    await this.queue.close();
  }

  // Removes every job from the queue. Used by the tests.
  async reset(): Promise<void> {
    await this.queue.obliterate({ force: true });
  }
}

export function createBullPublisher(
  settings: QueueSettings = config.queue,
): NotificationPublisher {
  return new BullNotificationPublisher(settings);
}
