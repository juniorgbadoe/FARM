import { Router } from 'express';
import { createHouseSchema, updateHouseSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { createHouse, deleteHouse, listHouses, updateHouse } from './houses.service';

export const housesRouter = Router({ mergeParams: true });

housesRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ houses: await listHouses(req.params.farmId) });
  })
);

housesRouter.post(
  '/',
  requireFarmRole('MANAGER'),
  validateBody(createHouseSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ house: await createHouse(req.params.farmId, req.body) });
  })
);

housesRouter.patch(
  '/:houseId',
  requireFarmRole('MANAGER'),
  validateBody(updateHouseSchema),
  asyncHandler(async (req, res) => {
    res.json({ house: await updateHouse(req.params.farmId, req.params.houseId, req.body) });
  })
);

housesRouter.delete(
  '/:houseId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    await deleteHouse(req.params.farmId, req.params.houseId);
    res.status(204).end();
  })
);
