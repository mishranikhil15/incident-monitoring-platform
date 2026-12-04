import express, { Express } from 'express';
import { API_PREFIX, JSON_BODY_LIMIT } from './constants';
import { AppDependencies } from './interfaces';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { createRoutes } from './routes/api.routes';

export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(API_PREFIX, createRoutes(deps));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
