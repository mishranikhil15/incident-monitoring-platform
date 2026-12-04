export const API_PREFIX = '/api';

export const JSON_BODY_LIMIT = '1mb';

export const DB_POOL = {
  max: 20,
  min: 0,
  acquire: 30000,
  idle: 10000,
} as const;

export const DASHBOARD_RECENT_INCIDENTS_LIMIT = 10;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

// positive whole number that always fits in a Postgres BIGINT (at most 18 digits)
export const ID_PATTERN = /^[1-9][0-9]{0,17}$/;

export const VALIDATION_LIMITS = {
  NAME_MAX: 100,
  EVENT_ID_MAX: 128,
  MESSAGE_MAX: 1000,
  THRESHOLD_MAX: 100000,
  WINDOW_SECONDS_MAX: 86400,
} as const;
