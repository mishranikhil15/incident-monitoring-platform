export const SEVERITIES = ['INFO', 'WARNING', 'HIGH', 'CRITICAL'] as const;

export const INCIDENT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;

export const NOTIFICATION_STATUSES = ['PENDING', 'SENT'] as const;

export const INCIDENT_STATUS = {
  OPEN: 'OPEN',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  RESOLVED: 'RESOLVED',
} as const;

export const NOTIFICATION_STATUS = {
  PENDING: 'PENDING',
  SENT: 'SENT',
} as const;

export const PROCESS_OUTCOME = {
  SENT: 'sent',
  ALREADY_SENT: 'already_sent',
  MISSING: 'missing',
} as const;
