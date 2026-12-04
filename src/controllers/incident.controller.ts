import { NextFunction, Request, Response } from 'express';
import { MESSAGES } from '../constants';
import { IncidentListOptions } from '../interfaces';
import {
  acknowledgeIncident,
  getIncident,
  listIncidents,
  resolveIncident,
} from '../services/incident.service';
import { sendSuccess } from '../utils/response';
import { idParamSchema, incidentListSchema, validate } from '../validators';

export function createIncidentController() {
  return {
    async list(req: Request, res: Response, next: NextFunction) {
      try {
        const options = validate<IncidentListOptions>(
          incidentListSchema,
          req.query,
        );
        const result = await listIncidents(options);
        sendSuccess(res, result, MESSAGES.INCIDENT_LIST_FETCHED);
      } catch (error) {
        next(error);
      }
    },

    async get(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = validate<{ id: string }>(idParamSchema, req.params);
        const incident = await getIncident(id);
        sendSuccess(res, incident, MESSAGES.INCIDENT_FETCHED);
      } catch (error) {
        next(error);
      }
    },

    async acknowledge(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = validate<{ id: string }>(idParamSchema, req.params);
        const incident = await acknowledgeIncident(id);
        sendSuccess(res, incident, MESSAGES.INCIDENT_ACKNOWLEDGED);
      } catch (error) {
        next(error);
      }
    },

    async resolve(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = validate<{ id: string }>(idParamSchema, req.params);
        const incident = await resolveIncident(id);
        sendSuccess(res, incident, MESSAGES.INCIDENT_RESOLVED);
      } catch (error) {
        next(error);
      }
    },
  };
}
