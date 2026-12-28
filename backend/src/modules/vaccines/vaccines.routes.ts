import { Router } from 'express';
import { createVaccineSchema, updateVaccineSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createVaccine,
  deleteAllVaccines,
  deleteVaccine,
  listVaccines,
  updateVaccine
} from './vaccines.service';

export const vaccinesRouter = Router({ mergeParams: true });

vaccinesRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({
      vaccines: await listVaccines(req.params.farmId, req.params.batchId)
    });
  })
);

vaccinesRouter.post(
  '/',
  requireFarmRole('MANAGER'),
  validateBody(createVaccineSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({
      vaccine: await createVaccine(req.params.farmId, req.params.batchId, req.body)
    });
  })
);

vaccinesRouter.patch(
  '/:vaccineId',
  requireFarmRole('MANAGER'),
  validateBody(updateVaccineSchema),
  asyncHandler(async (req, res) => {
    res.json({
      vaccine: await updateVaccine(
        req.params.farmId,
        req.params.batchId,
        req.params.vaccineId,
        req.body
      )
    });
  })
);

vaccinesRouter.delete(
  '/',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    const deleted = await deleteAllVaccines(req.params.farmId, req.params.batchId);
    res.json({ deleted });
  })
);

vaccinesRouter.delete(
  '/:vaccineId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    await deleteVaccine(req.params.farmId, req.params.batchId, req.params.vaccineId);
    res.status(204).end();
  })
);
