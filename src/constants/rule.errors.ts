import type { ErrorDefinition } from '../interfaces';
import { HTTP_STATUS } from './http.constants';

// Errors raised by the rule service.
export const RULE_ERRORS = {
  RULE_NOT_FOUND: {
    status: HTTP_STATUS.NOT_FOUND,
    code: 'RULE_NOT_FOUND',
    message: 'Rule not found',
  },
  RULE_ALREADY_EXISTS: {
    status: HTTP_STATUS.CONFLICT,
    code: 'RULE_ALREADY_EXISTS',
    message: 'A rule for this service and event type already exists',
  },
} as const satisfies Record<string, ErrorDefinition>;
