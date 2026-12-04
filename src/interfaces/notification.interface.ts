import { PROCESS_OUTCOME } from '../constants';
import { Severity } from './common.interface';

export type ProcessOutcome =
  (typeof PROCESS_OUTCOME)[keyof typeof PROCESS_OUTCOME];

export interface NotificationPayload {
  incidentId: string;
  ruleId: string;
  service: string;
  severity: Severity;
  createdAt: Date;
}

export interface NotificationJobData {
  incidentId: string;
}

export type DeliverNotification = (
  payload: NotificationPayload,
) => Promise<void>;

export interface NotificationPublisher {
  publish(incidentId: string): Promise<void>;
  close(): Promise<void>;
  reset(): Promise<void>;
}

export interface QueueSettings {
  name: string;
  attempts: number;
  backoffMs: number;
}
