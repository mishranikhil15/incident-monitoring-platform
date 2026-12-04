import { Job, Queue, Worker } from 'bullmq';
import { redisConnection } from '../queues/notification.queue';
import {
  processNotification,
  requeuePending,
} from '../services/notification.service';
import {
  SWEEP_JOB_NAME,
  SWEEP_SCHEDULER_ID,
  WORKER_DEFAULT_CONCURRENCY,
} from '../constants';
import {
  NotificationJobData,
  WorkerHandle,
  WorkerOptions,
} from '../interfaces';
import { errorMessage, logger } from '../utils/logger';

// One worker handles two kinds of job:
//   1. a notification for one incident
//   2. the repeating sweep that re-queues notifications still PENDING
// A job that throws is retried by BullMQ.
export class NotificationWorker implements WorkerHandle {
  private readonly worker: Worker<NotificationJobData>;
  private readonly scheduler: Queue;

  constructor(private readonly options: WorkerOptions) {
    this.worker = this.createWorker();
    this.scheduler = this.createScheduler();
    this.scheduleSweep();
    this.sweepNow();
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.scheduler.close();
  }

  private createWorker(): Worker<NotificationJobData> {
    const worker = new Worker<NotificationJobData>(
      this.options.queueName,
      job => this.processJob(job),
      {
        connection: redisConnection(),
        concurrency: this.options.concurrency ?? WORKER_DEFAULT_CONCURRENCY,
      },
    );
    worker.on('failed', (job, error) => {
      logger.warn('Job failed', { jobId: job?.id, error: errorMessage(error) });
    });
    worker.on('error', error => {
      logger.warn('Worker error', { error: errorMessage(error) });
    });
    return worker;
  }

  private createScheduler(): Queue {
    const scheduler = new Queue(this.options.queueName, {
      connection: redisConnection(),
    });
    scheduler.on('error', error => {
      logger.warn('Scheduler error', { error: errorMessage(error) });
    });
    return scheduler;
  }

  private async processJob(job: Job<NotificationJobData>): Promise<void> {
    if (job.name === SWEEP_JOB_NAME) {
      await requeuePending(this.options.publisher);
      return;
    }
    await this.sendNotification(job);
  }

  private async sendNotification(job: Job<NotificationJobData>): Promise<void> {
    const { incidentId } = job.data;
    const outcome = await processNotification(
      this.options.sequelize,
      incidentId,
      this.options.deliver,
    );
    logger.info('Notification job finished', {
      incidentId,
      outcome,
      attempt: job.attemptsMade + 1,
    });
  }

  // The repeat is a BullMQ job scheduler: the schedule is kept in Redis,
  // so the app needs no setInterval.
  private scheduleSweep(): void {
    this.scheduler
      .upsertJobScheduler(
        SWEEP_SCHEDULER_ID,
        { every: this.options.sweepIntervalMs },
        { name: SWEEP_JOB_NAME, opts: { removeOnComplete: true } },
      )
      .catch(error => {
        logger.warn('Could not schedule the sweep', {
          error: errorMessage(error),
        });
      });
  }

  // Sweep right now, so a restart does not wait for the next schedule.
  private sweepNow(): void {
    requeuePending(this.options.publisher).catch(error => {
      logger.warn('First sweep failed', { error: errorMessage(error) });
    });
  }
}

export function startNotificationWorker(options: WorkerOptions): WorkerHandle {
  return new NotificationWorker(options);
}
