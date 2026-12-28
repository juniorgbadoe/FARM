import { Router } from 'express';
import { calendarQuerySchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateQuery } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { getCalendar } from './calendar.service';

export const calendarRouter = Router({ mergeParams: true });

calendarRouter.get(
  '/',
  requireFarmRole('WORKER'),
  validateQuery(calendarQuerySchema),
  asyncHandler(async (req, res) => {
    const { from, to } = calendarQuerySchema.parse(req.query);
    res.json(await getCalendar(req.params.farmId, from, to));
  })
);
