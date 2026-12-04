import { Sequelize } from 'sequelize';
import { NotificationPublisher } from './notification.interface';

export interface AppDependencies {
  sequelize: Sequelize;
  publisher: NotificationPublisher;
}
