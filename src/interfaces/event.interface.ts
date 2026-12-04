import { Incident } from './incident.interface';
import { Severity } from './common.interface';

export interface EventInput {
  eventId: string;
  service: string;
  eventType: string;
  severity: Severity;
  message: string;
  metadata: Record<string, unknown>;
  occurredAt: Date;
}

export interface StoredEvent {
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

export interface IngestResult {
  eventId: string;
  incidents: Incident[];
}
