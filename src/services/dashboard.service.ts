import { fn, col, Op } from 'sequelize';
import { EventModel, IncidentModel } from '../db/models';
import {
  DASHBOARD_RECENT_INCIDENTS_LIMIT,
  INCIDENT_STATUS,
} from '../constants';
import {
  DashboardStats,
  ServiceCount,
  SeverityCount,
  Severity,
} from '../interfaces';
import { toIncident } from './mappers';

export async function getDashboardStats(): Promise<DashboardStats> {
  const [
    totalEvents,
    bySeverity,
    activeIncidents,
    resolvedIncidents,
    topServices,
    recent,
  ] = await Promise.all([
    EventModel.count(),
    EventModel.findAll({
      attributes: ['severity', [fn('COUNT', col('id')), 'count']],
      group: ['severity'],
      raw: true,
    }) as unknown as Promise<SeverityCount[]>,
    IncidentModel.count({
      where: { status: { [Op.ne]: INCIDENT_STATUS.RESOLVED } },
    }),
    IncidentModel.count({ where: { status: INCIDENT_STATUS.RESOLVED } }),
    EventModel.findAll({
      attributes: ['service', [fn('COUNT', col('id')), 'count']],
      group: ['service'],
      order: [
        [fn('COUNT', col('id')), 'DESC'],
        ['service', 'ASC'],
      ],
      limit: 1,
      raw: true,
    }) as unknown as Promise<ServiceCount[]>,
    IncidentModel.findAll({
      order: [['createdAt', 'DESC']],
      limit: DASHBOARD_RECENT_INCIDENTS_LIMIT,
    }),
  ]);

  const eventsBySeverity: Record<Severity, number> = {
    INFO: 0,
    WARNING: 0,
    HIGH: 0,
    CRITICAL: 0,
  };
  for (const row of bySeverity)
    eventsBySeverity[row.severity] = Number(row.count);

  return {
    totalEvents,
    eventsBySeverity,
    activeIncidents,
    resolvedIncidents,
    mostFailingService: topServices[0]
      ? {
          service: topServices[0].service,
          eventCount: Number(topServices[0].count),
        }
      : null,
    recentIncidents: recent.map(toIncident),
  };
}
