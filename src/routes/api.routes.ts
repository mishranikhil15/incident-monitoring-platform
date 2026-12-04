import { Router } from 'express';
import { AppDependencies } from '../interfaces';
import { createDashboardController } from '../controllers/dashboard.controller';
import { createEventController } from '../controllers/event.controller';
import { createIncidentController } from '../controllers/incident.controller';
import { createRuleController } from '../controllers/rule.controller';

export function createRoutes(deps: AppDependencies): Router {
  const router = Router();
  const events = createEventController(deps);
  const rules = createRuleController();
  const incidents = createIncidentController();
  const dashboard = createDashboardController(deps);

  router.get('/health', dashboard.health);

  router.post('/events', events.ingest);

  router.post('/rules', rules.create);
  router.get('/rules', rules.list);
  router.patch('/rules/:id', rules.update);

  router.get('/incidents', incidents.list);
  router.get('/incidents/:id', incidents.get);
  router.patch('/incidents/:id/acknowledge', incidents.acknowledge);
  router.patch('/incidents/:id/resolve', incidents.resolve);

  router.get('/dashboard/stats', dashboard.stats);

  return router;
}
