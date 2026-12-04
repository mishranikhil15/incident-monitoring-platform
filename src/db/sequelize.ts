import { Sequelize } from 'sequelize';
import { config } from '../config/env';
import { DB_POOL } from '../constants';
import { initModels } from './models';

export function createSequelize(): Sequelize {
  const { host, port, user, password, name } = config.db;
  const sequelize = new Sequelize(name, user, password, {
    host,
    port,
    dialect: 'postgres',
    logging: false,
    pool: { ...DB_POOL },
  });
  initModels(sequelize);
  return sequelize;
}
