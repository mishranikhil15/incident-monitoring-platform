import { NextFunction, Request, Response } from 'express';
import { MESSAGES } from '../constants';
import { AppDependencies } from '../interfaces';
import { getDashboardStats } from '../services/dashboard.service';
import { sendSuccess } from '../utils/response';

export function createDashboardController(deps: AppDependencies) {
  return {
    async stats(_req: Request, res: Response, next: NextFunction) {
      try {
        const stats = await getDashboardStats();
        sendSuccess(res, stats, MESSAGES.DASHBOARD_FETCHED);
      } catch (error) {
        next(error);
      }
    },

    async health(_req: Request, res: Response, next: NextFunction) {
      try {
        await deps.sequelize.authenticate();
        sendSuccess(res, { status: 'ok' }, MESSAGES.HEALTH_OK);
      } catch (error) {
        next(error);
      }
    },
  };
}
