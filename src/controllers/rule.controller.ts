import { NextFunction, Request, Response } from 'express';
import { createRule, listRules, updateRule } from '../services/rule.service';
import { CreateRuleInput, UpdateRuleInput } from '../interfaces';
import { HTTP_STATUS, MESSAGES } from '../constants';
import { sendSuccess } from '../utils/response';
import {
  createRuleSchema,
  idParamSchema,
  updateRuleSchema,
  validate,
} from '../validators';

export function createRuleController() {
  return {
    async create(req: Request, res: Response, next: NextFunction) {
      try {
        const input = validate<CreateRuleInput>(createRuleSchema, req.body);
        const rule = await createRule(input);
        sendSuccess(res, rule, MESSAGES.RULE_CREATED, HTTP_STATUS.CREATED);
      } catch (error) {
        next(error);
      }
    },

    async list(_req: Request, res: Response, next: NextFunction) {
      try {
        const rules = await listRules();
        sendSuccess(res, rules, MESSAGES.RULE_LIST_FETCHED);
      } catch (error) {
        next(error);
      }
    },

    async update(req: Request, res: Response, next: NextFunction) {
      try {
        const { id } = validate<{ id: string }>(idParamSchema, req.params);
        const input = validate<UpdateRuleInput>(updateRuleSchema, req.body);
        const rule = await updateRule(id, input);
        sendSuccess(res, rule, MESSAGES.RULE_UPDATED);
      } catch (error) {
        next(error);
      }
    },
  };
}
