import { Response } from 'express';
import { HTTP_STATUS } from '../constants';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message: string,
  status: number = HTTP_STATUS.OK,
): void {
  res.status(status).json({ success: true, message, data });
}
