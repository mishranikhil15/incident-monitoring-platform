import type { ErrorDefinition } from '../interfaces';
import { HTTP_STATUS } from './http.constants';

// Common errors used by the whole API. Service specific errors live in
// incident.errors.ts and rule.errors.ts.
export const ERRORS = {
  VALIDATION: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: 'VALIDATION_ERROR',
    message: 'Invalid request',
  },
  INVALID_JSON: {
    status: HTTP_STATUS.BAD_REQUEST,
    code: 'VALIDATION_ERROR',
    message: 'Request body is not valid JSON',
  },
  NOT_FOUND: {
    status: HTTP_STATUS.NOT_FOUND,
    code: 'NOT_FOUND',
    message: 'Not found',
  },
  CONFLICT: {
    status: HTTP_STATUS.CONFLICT,
    code: 'CONFLICT',
    message: 'A record with the same unique value already exists',
  },
  INTERNAL: {
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong',
  },
} as const satisfies Record<string, ErrorDefinition>;
