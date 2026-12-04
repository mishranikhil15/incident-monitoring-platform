import { literal, Sequelize } from 'sequelize';
import { IncidentModel, NotificationModel } from '../db/models';
import {
  NOTIFICATION_STATUS,
  PROCESS_OUTCOME,
  REQUEUE_BATCH_LIMIT,
} from '../constants';
import {
  DeliverNotification,
  NotificationPayload,
  NotificationPublisher,
  ProcessOutcome,
} from '../interfaces';
import { errorMessage, logger } from '../utils/logger';

export const logDelivery: DeliverNotification = async payload => {
  logger.info('Incident notification delivered', { ...payload });
};

export async function processNotification(
  sequelize: Sequelize,
  incidentId: string,
  deliver: DeliverNotification,
): Promise<ProcessOutcome> {
  const transaction = await sequelize.transaction();
  try {
    const notification = await NotificationModel.findOne({
      where: { incidentId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!notification) {
      await transaction.commit();
      return PROCESS_OUTCOME.MISSING;
    }
    if (notification.status === NOTIFICATION_STATUS.SENT) {
      await transaction.commit();
      return PROCESS_OUTCOME.ALREADY_SENT;
    }

    const incident = await IncidentModel.findByPk(incidentId, { transaction });
    if (!incident) {
      await transaction.commit();
      return PROCESS_OUTCOME.MISSING;
    }

    const payload: NotificationPayload = {
      incidentId: incident.id,
      ruleId: incident.ruleId,
      service: incident.service,
      severity: incident.severity,
      createdAt: incident.createdAt,
    };

    await deliver(payload);

    await notification.update(
      {
        status: NOTIFICATION_STATUS.SENT,
        deliveredAt: new Date(),
        attempts: notification.attempts + 1,
        lastError: null,
      },
      { transaction },
    );
    await transaction.commit();
    return PROCESS_OUTCOME.SENT;
  } catch (error) {
    await transaction.rollback();
    await recordFailure(incidentId, error);
    throw error;
  }
}

// Saves why a delivery failed. BullMQ then retries the job.
async function recordFailure(
  incidentId: string,
  error: unknown,
): Promise<void> {
  await NotificationModel.update(
    { attempts: literal('"attempts" + 1'), lastError: errorMessage(error) },
    { where: { incidentId, status: NOTIFICATION_STATUS.PENDING } },
  );
}

export async function requeuePending(
  publisher: NotificationPublisher,
): Promise<number> {
  const pending = await NotificationModel.findAll({
    where: { status: NOTIFICATION_STATUS.PENDING },
    attributes: ['incidentId'],
    order: [['createdAt', 'ASC']],
    limit: REQUEUE_BATCH_LIMIT,
  });

  let requeued = 0;
  for (const row of pending) {
    try {
      await publisher.publish(row.incidentId);
      requeued += 1;
    } catch (error) {
      logger.warn('Could not requeue notification', {
        incidentId: row.incidentId,
        error: errorMessage(error),
      });
    }
  }
  if (requeued > 0) logger.info('Requeued notifications', { requeued });
  return requeued;
}

export async function publishSafely(
  publisher: NotificationPublisher,
  incidentId: string,
): Promise<boolean> {
  try {
    await publisher.publish(incidentId);
    return true;
  } catch (error) {
    logger.warn('Queue unavailable, notification stays pending', {
      incidentId,
      error: errorMessage(error),
    });
    return false;
  }
}
