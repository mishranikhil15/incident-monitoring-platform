export const NOTIFICATION_JOB_NAME = 'incident-notification';

// BullMQ refuses custom job ids that are plain integers, so the numeric incident id gets a prefix
export const NOTIFICATION_JOB_ID_PREFIX = 'incident-';

// The repeating job that re-queues PENDING notifications
export const SWEEP_JOB_NAME = 'sweep-pending-notifications';
export const SWEEP_SCHEDULER_ID = 'pending-notification-sweeper';

export const WORKER_DEFAULT_CONCURRENCY = 5;

export const REQUEUE_BATCH_LIMIT = 500;
