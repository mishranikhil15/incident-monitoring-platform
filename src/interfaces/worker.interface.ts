import { Sequelize } from 'sequelize';
import {
  DeliverNotification,
  NotificationPublisher,
} from './notification.interface';

export interface WorkerOptions {
  sequelize: Sequelize;
  publisher: NotificationPublisher;
  deliver: DeliverNotification;
  queueName: string;
  sweepIntervalMs: number;
  concurrency?: number;
}

export interface WorkerHandle {
  close(): Promise<void>;
}
