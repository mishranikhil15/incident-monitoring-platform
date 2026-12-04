import { DataTypes, Model, Sequelize } from 'sequelize';
import { NOTIFICATION_STATUS, NOTIFICATION_STATUSES } from '../../constants';
import {
  NotificationAttributes,
  NotificationCreationAttributes,
} from '../../interfaces';
import { IncidentModel } from './incident.model';
import { bigintPrimaryKey } from './shared';

export interface NotificationModel extends NotificationAttributes {}
export class NotificationModel extends Model<
  NotificationAttributes,
  NotificationCreationAttributes
> {}

export function initNotificationModel(sequelize: Sequelize): void {
  NotificationModel.init(
    {
      id: bigintPrimaryKey,
      incidentId: { type: DataTypes.BIGINT, allowNull: false, unique: true },
      status: {
        type: DataTypes.ENUM(...NOTIFICATION_STATUSES),
        allowNull: false,
        defaultValue: NOTIFICATION_STATUS.PENDING,
      },
      attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      lastError: { type: DataTypes.TEXT, allowNull: true },
      createdAt: DataTypes.DATE,
      deliveredAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      tableName: 'notifications',
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );
}

export function associateNotificationModel(): void {
  NotificationModel.belongsTo(IncidentModel, {
    foreignKey: 'incidentId',
    as: 'incident',
  });
}
