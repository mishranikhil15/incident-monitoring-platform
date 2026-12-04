import { NextFunction, Request, Response } from 'express';
import { UniqueConstraintError } from 'sequelize';
import { ERRORS } from '../constants';
import { ErrorDefinition, ErrorDetail } from '../interfaces';
import { AppError } from '../utils/errors';
import { errorMessage, logger } from '../utils/logger';

function sendError(
  res: Response,
  error: ErrorDefinition,
  details?: ErrorDetail[],
): void {
  res.status(error.status).json({
    success: false,
    error: { code: error.code, message: error.message, details },
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  const message = `Route ${req.method} ${req.path} not found`;
  sendError(res, { ...ERRORS.NOT_FOUND, message });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    sendError(res, error, error.details);
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    sendError(res, ERRORS.INVALID_JSON);
    return;
  }

  if (error instanceof UniqueConstraintError) {
    sendError(res, ERRORS.CONFLICT);
    return;
  }

  logger.error('Unhandled error', { error: errorMessage(error) });
  sendError(res, ERRORS.INTERNAL);
}
