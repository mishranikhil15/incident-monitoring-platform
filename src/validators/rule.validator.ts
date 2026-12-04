import Joi from 'joi';
import { VALIDATION_LIMITS } from '../constants';
import { nameField, positiveInt, severityField } from './common.validator';

const thresholdCount = positiveInt(VALIDATION_LIMITS.THRESHOLD_MAX);
const windowSeconds = positiveInt(VALIDATION_LIMITS.WINDOW_SECONDS_MAX);

export const createRuleSchema = Joi.object({
  service: nameField.required(),
  eventType: nameField.required(),
  thresholdCount: thresholdCount.required(),
  windowSeconds: windowSeconds.required(),
  severity: severityField.required(),
  enabled: Joi.boolean().default(true),
});

// Every field is optional here, but at least one must be sent.
export const updateRuleSchema = Joi.object({
  service: nameField,
  eventType: nameField,
  thresholdCount,
  windowSeconds,
  severity: severityField,
  enabled: Joi.boolean(),
}).min(1);
