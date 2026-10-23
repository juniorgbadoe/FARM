import { Router } from 'express';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { getDashboard } from './dashboard.service';

export const dashboardRouter = Router({ mergeParams: true });

dashboardRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json(await getDashboard(req.params.farmId));
  })
);
