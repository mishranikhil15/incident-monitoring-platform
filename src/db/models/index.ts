import { Sequelize } from 'sequelize';
import { associateEventModel, initEventModel } from './event.model';
import { initIncidentEventModel } from './incident-event.model';
import { associateIncidentModel, initIncidentModel } from './incident.model';
import {
  associateNotificationModel,
  initNotificationModel,
} from './notification.model';
import { associateRuleModel, initRuleModel } from './rule.model';

export { EventModel } from './event.model';
export { IncidentEventModel } from './incident-event.model';
export { IncidentModel } from './incident.model';
export { NotificationModel } from './notification.model';
export { RuleModel } from './rule.model';

export function initModels(sequelize: Sequelize): void {
  // 1. describe every table first
  initRuleModel(sequelize);
  initEventModel(sequelize);
  initIncidentModel(sequelize);
  initIncidentEventModel(sequelize);
  initNotificationModel(sequelize);

  // 2. then connect them, once every model exists
  associateRuleModel();
  associateEventModel();
  associateIncidentModel();
  associateNotificationModel();
}
