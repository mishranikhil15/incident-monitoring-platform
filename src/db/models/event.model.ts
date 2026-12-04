import { DataTypes, Model, Sequelize } from 'sequelize';
import { SEVERITIES } from '../../constants';
import { EventAttributes, EventCreationAttributes } from '../../interfaces';
import { IncidentEventModel } from './incident-event.model';
import { IncidentModel } from './incident.model';

export interface EventModel extends EventAttributes {}
export class EventModel extends Model<
  EventAttributes,
  EventCreationAttributes
> {}

export function initEventModel(sequelize: Sequelize): void {
  EventModel.init(
    {
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      eventId: { type: DataTypes.STRING, allowNull: false, unique: true },
      service: { type: DataTypes.STRING, allowNull: false },
      eventType: { type: DataTypes.STRING, allowNull: false },
      severity: { type: DataTypes.ENUM(...SEVERITIES), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: false },
      metadata: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      occurredAt: { type: DataTypes.DATE, allowNull: false },
      receivedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    { sequelize, tableName: 'events', underscored: true, timestamps: false },
  );
}

export function associateEventModel(): void {
  EventModel.belongsToMany(IncidentModel, {
    through: IncidentEventModel,
    foreignKey: 'eventId',
    otherKey: 'incidentId',
    as: 'incidents',
  });
}
