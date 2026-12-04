import { Op, Sequelize, Transaction } from 'sequelize';
import {
  EventModel,
  IncidentEventModel,
  IncidentModel,
  NotificationModel,
  RuleModel,
} from '../db/models';
import { INCIDENT_ERRORS, INCIDENT_STATUS } from '../constants';
import {
  Incident,
  IncidentDetail,
  IncidentListOptions,
  IncidentListResult,
  IncidentStatus,
  IncidentStatusChange,
  Rule,
} from '../interfaces';
import { AppError } from '../utils/errors';
import { toEvent, toIncident, toRule } from './mappers';

export async function evaluateRule(
  sequelize: Sequelize,
  transaction: Transaction,
  rule: Rule,
): Promise<Incident | null> {
  const activeCount = await IncidentModel.count({
    where: {
      ruleId: rule.id,
      service: rule.service,
      status: { [Op.ne]: INCIDENT_STATUS.RESOLVED },
    },
    transaction,
  });
  if (activeCount > 0) return null;

  const latest = await EventModel.max<Date, EventModel>('occurredAt', {
    where: { service: rule.service, eventType: rule.eventType },
    transaction,
  });
  if (!latest) return null;

  const windowEnd = new Date(latest);
  const windowStart = new Date(windowEnd.getTime() - rule.windowSeconds * 1000);
  const alreadyUsed = sequelize.literal(
    `(SELECT ie.event_id FROM incident_events ie JOIN incidents i ON i.id = ie.incident_id WHERE i.rule_id = ${sequelize.escape(rule.id)})`,
  );

  const inWindow = await EventModel.findAll({
    attributes: ['id'],
    where: {
      service: rule.service,
      eventType: rule.eventType,
      occurredAt: { [Op.between]: [windowStart, windowEnd] },
      id: { [Op.notIn]: alreadyUsed },
    },
    order: [
      ['occurredAt', 'ASC'],
      ['id', 'ASC'],
    ],
    transaction,
  });
  if (inWindow.length < rule.thresholdCount) return null;

  const incident = await IncidentModel.create(
    { ruleId: rule.id, service: rule.service, severity: rule.severity },
    { transaction },
  );

  await IncidentEventModel.bulkCreate(
    inWindow.map(event => ({
      incidentId: incident.id,
      eventId: String(event.id),
    })),
    { transaction },
  );

  await NotificationModel.create({ incidentId: incident.id }, { transaction });

  return toIncident(incident);
}

export async function listIncidents(
  options: IncidentListOptions,
): Promise<IncidentListResult> {
  const where: { status?: IncidentStatus; service?: string } = {};
  if (options.status) where.status = options.status;
  if (options.service) where.service = options.service;

  const { rows, count } = await IncidentModel.findAndCountAll({
    where,
    order: [
      ['createdAt', 'DESC'],
      ['id', 'ASC'],
    ],
    limit: options.limit,
    offset: (options.page - 1) * options.limit,
  });

  return {
    items: rows.map(toIncident),
    total: count,
    page: options.page,
    limit: options.limit,
  };
}

export async function getIncident(id: string): Promise<IncidentDetail> {
  const incident = await IncidentModel.findByPk(id, {
    include: [
      { model: RuleModel, as: 'rule' },
      { model: EventModel, as: 'events', through: { attributes: [] } },
    ],
    order: [[{ model: EventModel, as: 'events' }, 'occurredAt', 'ASC']],
  });
  if (!incident || !incident.rule) {
    throw new AppError(INCIDENT_ERRORS.INCIDENT_NOT_FOUND);
  }

  return {
    ...toIncident(incident),
    rule: toRule(incident.rule),
    events: (incident.events ?? []).map(toEvent),
  };
}

async function changeStatus(
  id: string,
  allowedFrom: IncidentStatus[],
  changes: IncidentStatusChange,
  actionName: string,
): Promise<IncidentDetail> {
  const [updated] = await IncidentModel.update(changes, {
    where: { id, status: { [Op.in]: allowedFrom } },
  });

  if (updated === 0) {
    const existing = await IncidentModel.findByPk(id, {
      attributes: ['status'],
    });
    if (!existing) throw new AppError(INCIDENT_ERRORS.INCIDENT_NOT_FOUND);
    throw new AppError(
      INCIDENT_ERRORS.INCIDENT_INVALID_STATE,
      `Cannot ${actionName} an incident that is ${existing.status}`,
    );
  }

  return getIncident(id);
}

export function acknowledgeIncident(id: string): Promise<IncidentDetail> {
  return changeStatus(
    id,
    [INCIDENT_STATUS.OPEN],
    { status: INCIDENT_STATUS.ACKNOWLEDGED, acknowledgedAt: new Date() },
    'acknowledge',
  );
}

export function resolveIncident(id: string): Promise<IncidentDetail> {
  return changeStatus(
    id,
    [INCIDENT_STATUS.OPEN, INCIDENT_STATUS.ACKNOWLEDGED],
    { status: INCIDENT_STATUS.RESOLVED, resolvedAt: new Date() },
    'resolve',
  );
}
