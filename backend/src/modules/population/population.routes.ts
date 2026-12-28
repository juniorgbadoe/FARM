import { Router } from 'express';
import { createPopulationMovementSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createMovement,
  deleteMovement,
  getPopulationGroup,
  getPopulationOverview
} from './population.service';

export const populationRouter = Router({ mergeParams: true });

populationRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json(await getPopulationOverview(req.params.farmId));
  })
);

populationRouter.get(
  '/:batchId',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json(await getPopulationGroup(req.params.farmId, req.params.batchId));
  })
);

populationRouter.post(
  '/:batchId/movements',
  requireFarmRole('WORKER'),
  validateBody(createPopulationMovementSchema),
  asyncHandler(async (req, res) => {
    const result = await createMovement(req.params.farmId, req.params.batchId, req.body);
    res.status(201).json(result);
  })
);

populationRouter.delete(
  '/:batchId/movements/:movementId',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    await deleteMovement(req.params.farmId, req.params.batchId, req.params.movementId);
    res.status(204).end();
  })
);
