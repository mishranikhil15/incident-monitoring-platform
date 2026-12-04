import { DataTypes } from 'sequelize';

export const bigintPrimaryKey = {
  type: DataTypes.BIGINT,
  primaryKey: true,
  autoIncrement: true,
};
