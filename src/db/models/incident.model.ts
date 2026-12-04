import { DataTypes, Model, Sequelize } from 'sequelize';
import {
  INCIDENT_STATUS,
  INCIDENT_STATUSES,
  SEVERITIES,
} from '../../constants';
import {
  IncidentAttributes,
  IncidentCreationAttributes,
} from '../../interfaces';
import { EventModel } from './event.model';
import { IncidentEventModel } from './incident-event.model';
import { NotificationModel } from './notification.model';
import { RuleModel } from './rule.model';
import { bigintPrimaryKey } from './shared';

// Besides its own columns, an incident can carry its rule and events when they are loaded with `include`.
export interface IncidentModel extends IncidentAttributes {
  rule?: RuleModel;
  events?: EventModel[];
}
export class IncidentModel extends Model<
  IncidentAttributes,
  IncidentCreationAttributes
> {}

export function initIncidentModel(sequelize: Sequelize): void {
  IncidentModel.init(
    {
      id: bigintPrimaryKey,
      ruleId: { type: DataTypes.BIGINT, allowNull: false },
      service: { type: DataTypes.STRING, allowNull: false },
      severity: { type: DataTypes.ENUM(...SEVERITIES), allowNull: false },
      status: {
        type: DataTypes.ENUM(...INCIDENT_STATUSES),
        allowNull: false,
        defaultValue: INCIDENT_STATUS.OPEN,
      },
      createdAt: DataTypes.DATE,
      acknowledgedAt: { type: DataTypes.DATE, allowNull: true },
      resolvedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      tableName: 'incidents',
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );
}

export function associateIncidentModel(): void {
  IncidentModel.belongsTo(RuleModel, { foreignKey: 'ruleId', as: 'rule' });
  IncidentModel.belongsToMany(EventModel, {
    through: IncidentEventModel,
    foreignKey: 'incidentId',
    otherKey: 'eventId',
    as: 'events',
  });
  IncidentModel.hasOne(NotificationModel, {
    foreignKey: 'incidentId',
    as: 'notification',
  });
}
