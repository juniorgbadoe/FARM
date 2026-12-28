import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { authRouter } from '../modules/auth/auth.routes';
import { batchesRouter } from '../modules/batches/batches.routes';
import { calendarRouter } from '../modules/calendar/calendar.routes';
import { careTemplateRouter } from '../modules/careTemplate/careTemplate.routes';
import { dailyLogsRouter } from '../modules/dailyLogs/dailyLogs.routes';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes';
import { farmsRouter } from '../modules/farms/farms.routes';
import { feedRouter } from '../modules/feed/feed.routes';
import { housesRouter } from '../modules/houses/houses.routes';
import { populationRouter } from '../modules/population/population.routes';
import { syncRouter } from '../modules/sync/sync.routes';
import { vaccinesRouter } from '../modules/vaccines/vaccines.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/sync', syncRouter);

apiRouter.use('/farms', authenticate, farmsRouter);
apiRouter.use('/farms/:farmId/houses', authenticate, housesRouter);
apiRouter.use('/farms/:farmId/batches', authenticate, batchesRouter);
apiRouter.use('/farms/:farmId/batches/:batchId/logs', authenticate, dailyLogsRouter);
apiRouter.use('/farms/:farmId/batches/:batchId/vaccines', authenticate, vaccinesRouter);
apiRouter.use('/farms/:farmId/feed', authenticate, feedRouter);
apiRouter.use('/farms/:farmId/dashboard', authenticate, dashboardRouter);
apiRouter.use('/farms/:farmId/calendar', authenticate, calendarRouter);
apiRouter.use('/farms/:farmId/care-template', authenticate, careTemplateRouter);
apiRouter.use('/farms/:farmId/population', authenticate, populationRouter);
