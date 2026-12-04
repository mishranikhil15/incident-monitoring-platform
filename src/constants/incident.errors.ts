import type { ErrorDefinition } from '../interfaces';
import { HTTP_STATUS } from './http.constants';

// Errors raised by the incident service.
export const INCIDENT_ERRORS = {
  INCIDENT_NOT_FOUND: {
    status: HTTP_STATUS.NOT_FOUND,
    code: 'INCIDENT_NOT_FOUND',
    message: 'Incident not found',
  },
  INCIDENT_INVALID_STATE: {
    status: HTTP_STATUS.CONFLICT,
    code: 'INCIDENT_INVALID_STATE',
    message: 'This action is not allowed in the incident current state',
  },
} as const satisfies Record<string, ErrorDefinition>;
