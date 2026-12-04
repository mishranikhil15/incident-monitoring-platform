import { IncidentStatus, Severity } from './common.interface';
import { StoredEvent } from './event.interface';
import { Rule } from './rule.interface';

export interface Incident {
  id: string;
  ruleId: string;
  service: string;
  severity: Severity;
  status: IncidentStatus;
  createdAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
}

export interface IncidentDetail extends Incident {
  rule: Rule;
  events: StoredEvent[];
}

export interface IncidentListOptions {
  status?: IncidentStatus;
  service?: string;
  limit: number;
  page: number;
}

export interface IncidentListResult {
  items: Incident[];
  total: number;
  page: number;
  limit: number;
}

export interface IncidentStatusChange {
  status: IncidentStatus;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
}
