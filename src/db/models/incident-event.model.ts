import { DataTypes, Model, Sequelize } from 'sequelize';
import {
  IncidentEventAttributes,
  IncidentEventCreationAttributes,
} from '../../interfaces';

export interface IncidentEventModel extends IncidentEventAttributes {}
export class IncidentEventModel extends Model<
  IncidentEventAttributes,
  IncidentEventCreationAttributes
> {}

export function initIncidentEventModel(sequelize: Sequelize): void {
  IncidentEventModel.init(
    {
      incidentId: { type: DataTypes.BIGINT, primaryKey: true },
      eventId: { type: DataTypes.BIGINT, primaryKey: true },
    },
    {
      sequelize,
      tableName: 'incident_events',
      underscored: true,
      timestamps: false,
    },
  );
}
