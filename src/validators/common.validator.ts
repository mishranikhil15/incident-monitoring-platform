import Joi from 'joi';
import {
  ERRORS,
  ID_PATTERN,
  SEVERITIES,
  VALIDATION_LIMITS,
} from '../constants';
import { AppError } from '../utils/errors';

// Small building blocks shared by the schemas.
export const text = (max: number) => Joi.string().trim().min(1).max(max);
export const positiveInt = (max: number) =>
  Joi.number().integer().min(1).max(max);

export const nameField = text(VALIDATION_LIMITS.NAME_MAX);
export const severityField = Joi.string().valid(...SEVERITIES);

export const idParamSchema = Joi.object({
  id: Joi.string().pattern(ID_PATTERN).required(),
});

export function validate<T>(schema: Joi.Schema, data: unknown): T {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });

  if (error) {
    const details = error.details.map(item => ({
      field: item.path.join('.'),
      message: item.message,
    }));
    throw new AppError(ERRORS.VALIDATION, undefined, details);
  }
  return value as T;
}
