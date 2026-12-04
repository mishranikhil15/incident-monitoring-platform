import {
  INCIDENT_STATUSES,
  NOTIFICATION_STATUSES,
  SEVERITIES,
} from '../constants';

export type Severity = (typeof SEVERITIES)[number];
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];
