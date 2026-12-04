import { Op } from 'sequelize';
import { RuleModel } from '../db/models';
import { RULE_ERRORS } from '../constants';
import { CreateRuleInput, Rule, UpdateRuleInput } from '../interfaces';
import { AppError } from '../utils/errors';
import { toRule } from './mappers';

// One rule per (service, eventType). Pass ignoreId when updating a rule.
async function assertRuleIsUnique(
  service: string,
  eventType: string,
  ignoreId?: string,
): Promise<void> {
  const existing = await RuleModel.findOne({
    where: {
      service,
      eventType,
      ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}),
    },
    attributes: ['id'],
  });
  if (existing) throw new AppError(RULE_ERRORS.RULE_ALREADY_EXISTS);
}

export async function createRule(input: CreateRuleInput): Promise<Rule> {
  await assertRuleIsUnique(input.service, input.eventType);
  const rule = await RuleModel.create(input);
  return toRule(rule);
}

export async function listRules(): Promise<Rule[]> {
  const rules = await RuleModel.findAll({
    order: [
      ['service', 'ASC'],
      ['eventType', 'ASC'],
    ],
  });
  return rules.map(toRule);
}

export async function updateRule(
  id: string,
  input: UpdateRuleInput,
): Promise<Rule> {
  const rule = await RuleModel.findByPk(id);
  if (!rule) throw new AppError(RULE_ERRORS.RULE_NOT_FOUND);

  await assertRuleIsUnique(
    input.service ?? rule.service,
    input.eventType ?? rule.eventType,
    id,
  );

  await rule.update(input);
  return toRule(rule);
}
