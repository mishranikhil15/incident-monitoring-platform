import Joi from 'joi';
import { INCIDENT_STATUSES, PAGINATION } from '../constants';
import { nameField, positiveInt } from './common.validator';

export const incidentListSchema = Joi.object({
  status: Joi.string().valid(...INCIDENT_STATUSES),
  service: nameField,
  limit: positiveInt(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  page: Joi.number().integer().min(1).default(PAGINATION.DEFAULT_PAGE),
});
