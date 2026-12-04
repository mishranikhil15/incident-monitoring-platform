// Messages returned with every successful response.
export const MESSAGES = {
  HEALTH_OK: 'Service is healthy',
  DASHBOARD_FETCHED: 'Dashboard fetched successfully',
  EVENT_INGESTED: 'Event ingested successfully',
  INCIDENT_LIST_FETCHED: 'Incidents fetched successfully',
  INCIDENT_FETCHED: 'Incident fetched successfully',
  INCIDENT_ACKNOWLEDGED: 'Incident acknowledged successfully',
  INCIDENT_RESOLVED: 'Incident resolved successfully',
  RULE_CREATED: 'Rule created successfully',
  RULE_LIST_FETCHED: 'Rules fetched successfully',
  RULE_UPDATED: 'Rule updated successfully',
} as const;
