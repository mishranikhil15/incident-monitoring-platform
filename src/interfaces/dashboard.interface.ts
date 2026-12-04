import { Severity } from './common.interface';
import { Incident } from './incident.interface';

export interface DashboardStats {
  totalEvents: number;
  eventsBySeverity: Record<Severity, number>;
  activeIncidents: number;
  resolvedIncidents: number;
  mostFailingService: { service: string; eventCount: number } | null;
  recentIncidents: Incident[];
}

export interface SeverityCount {
  severity: Severity;
  count: string;
}

export interface ServiceCount {
  service: string;
  count: string;
}
