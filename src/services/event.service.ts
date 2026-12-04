import { Sequelize } from 'sequelize';
import { EventModel, RuleModel } from '../db/models';
import { EVENT_ERRORS } from '../constants';
import { EventInput, Incident, IngestResult } from '../interfaces';
import { AppError } from '../utils/errors';
import { evaluateRule } from './incident.service';
import { toRule } from './mappers';

export async function ingestEvent(
  sequelize: Sequelize,
  input: EventInput,
): Promise<IngestResult> {
  const { eventId } = input;
  const transaction = await sequelize.transaction();
  try {
    const [saved] = await EventModel.bulkCreate(
      [
        {
          eventId,
          service: input.service,
          eventType: input.eventType,
          severity: input.severity,
          message: input.message,
          metadata: input.metadata,
          occurredAt: input.occurredAt,
        },
      ],
      { ignoreDuplicates: true, returning: true, transaction },
    );

    // Nothing was inserted: this eventId was already received.
    if (!saved.id) {
      throw new AppError(
        EVENT_ERRORS.EVENT_ALREADY_EXISTS,
        `Event ${eventId} has already been received`,
      );
    }

    const rules = await RuleModel.findAll({
      where: {
        service: input.service,
        eventType: input.eventType,
        enabled: true,
      },
      order: [['id', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    const incidents: Incident[] = [];
    for (const rule of rules) {
      const incident = await evaluateRule(sequelize, transaction, toRule(rule));
      if (incident) incidents.push(incident);
    }

    await transaction.commit();
    return { eventId, incidents };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
