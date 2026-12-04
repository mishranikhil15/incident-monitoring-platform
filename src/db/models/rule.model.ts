import { DataTypes, Model, Sequelize } from 'sequelize';
import { SEVERITIES } from '../../constants';
import { RuleAttributes, RuleCreationAttributes } from '../../interfaces';
import { IncidentModel } from './incident.model';
import { bigintPrimaryKey } from './shared';

// The interface gives the class its typed fields (same name, so TypeScript merges them).
export interface RuleModel extends RuleAttributes {}
export class RuleModel extends Model<RuleAttributes, RuleCreationAttributes> {}

export function initRuleModel(sequelize: Sequelize): void {
  RuleModel.init(
    {
      id: bigintPrimaryKey,
      service: { type: DataTypes.STRING, allowNull: false },
      eventType: { type: DataTypes.STRING, allowNull: false },
      thresholdCount: { type: DataTypes.INTEGER, allowNull: false },
      windowSeconds: { type: DataTypes.INTEGER, allowNull: false },
      severity: { type: DataTypes.ENUM(...SEVERITIES), allowNull: false },
      enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdAt: DataTypes.DATE,
      updatedAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'rules', underscored: true, timestamps: true },
  );
}

export function associateRuleModel(): void {
  RuleModel.hasMany(IncidentModel, { foreignKey: 'ruleId', as: 'incidents' });
}
