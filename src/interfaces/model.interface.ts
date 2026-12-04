import { Optional } from 'sequelize';
import {
  IncidentStatus,
  NotificationStatus,
  Severity,
} from './common.interface';

// "Attributes" describe one row exactly as it is stored in the table.
// "CreationAttributes" are the same fields, but the ones the database fills in by itself are optional.

export interface RuleAttributes {
  id: string;
  service: string;
  eventType: string;
  thresholdCount: number;
  windowSeconds: number;
  severity: Severity;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export type RuleCreationAttributes = Optional<
  RuleAttributes,
  'id' | 'enabled' | 'createdAt' | 'updatedAt'
>;

export interface EventAttributes {
  id: string;
  eventId: string;
  service: string;
  eventType: string;
  severity: Severity;
  message: string;
  metadata: Record<string, unknown>;
  occurredAt: Date;
  receivedAt: Date;
}
export type EventCreationAttributes = Optional<
  EventAttributes,
  'id' | 'receivedAt'
>;

export interface IncidentAttributes {
  id: string;
  ruleId: string;
  service: string;
  severity: Severity;
  status: IncidentStatus;
  createdAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
}
export type IncidentCreationAttributes = Optional<
  IncidentAttributes,
  'id' | 'status' | 'createdAt' | 'acknowledgedAt' | 'resolvedAt'
>;

export interface IncidentEventAttributes {
  incidentId: string;
  eventId: string;
}
export type IncidentEventCreationAttributes = IncidentEventAttributes;

export interface NotificationAttributes {
  id: string;
  incidentId: string;
  status: NotificationStatus;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
}
export type NotificationCreationAttributes = Optional<
  NotificationAttributes,
  'id' | 'status' | 'attempts' | 'lastError' | 'createdAt' | 'deliveredAt'
>;
