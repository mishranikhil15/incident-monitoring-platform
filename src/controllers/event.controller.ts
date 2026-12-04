import { NextFunction, Request, Response } from 'express';
import { AppDependencies, EventInput } from '../interfaces';
import { ingestEvent } from '../services/event.service';
import { publishSafely } from '../services/notification.service';
import { HTTP_STATUS, MESSAGES } from '../constants';
import { sendSuccess } from '../utils/response';
import { eventSchema, validate } from '../validators';

export function createEventController(deps: AppDependencies) {
  return {
    async ingest(req: Request, res: Response, next: NextFunction) {
      try {
        const input = validate<EventInput>(eventSchema, req.body);
        const result = await ingestEvent(deps.sequelize, input);

        for (const incident of result.incidents) {
          await publishSafely(deps.publisher, incident.id);
        }

        sendSuccess(
          res,
          {
            eventId: result.eventId,
            incidentsCreated: result.incidents.map(incident => incident.id),
          },
          MESSAGES.EVENT_INGESTED,
          HTTP_STATUS.CREATED,
        );
      } catch (error) {
        next(error);
      }
    },
  };
}
