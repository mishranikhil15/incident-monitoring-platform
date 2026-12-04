import Joi from 'joi';
import { VALIDATION_LIMITS } from '../constants';
import { nameField, severityField, text } from './common.validator';

export const eventSchema = Joi.object({
  eventId: text(VALIDATION_LIMITS.EVENT_ID_MAX).required(),
  service: nameField.required(),
  eventType: nameField.required(),
  severity: severityField.required(),
  message: text(VALIDATION_LIMITS.MESSAGE_MAX).required(),
  metadata: Joi.object().unknown(true).default({}),
  occurredAt: Joi.date()
    .iso()
    .default(() => new Date()),
});
