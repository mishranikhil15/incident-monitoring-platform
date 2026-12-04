import type { ErrorDefinition } from '../interfaces';
import { HTTP_STATUS } from './http.constants';

// Errors raised by the event service.
export const EVENT_ERRORS = {
  EVENT_ALREADY_EXISTS: {
    status: HTTP_STATUS.CONFLICT,
    code: 'EVENT_ALREADY_EXISTS',
    message: 'An event with this eventId has already been received',
  },
} as const satisfies Record<string, ErrorDefinition>;
