import { Router } from 'express';
import { createBatchSchema, updateBatchSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createBatch,
  deleteBatch,
  getBatch,
  listBatches,
  updateBatch
} from './batches.service';

export const batchesRouter = Router({ mergeParams: true });

batchesRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ batches: await listBatches(req.params.farmId) });
  })
);

batchesRouter.get(
  '/:batchId',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ batch: await getBatch(req.params.farmId, req.params.batchId) });
  })
);

batchesRouter.post(
  '/',
  requireFarmRole('MANAGER'),
  validateBody(createBatchSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ batch: await createBatch(req.params.farmId, req.body) });
  })
);

batchesRouter.patch(
  '/:batchId',
  requireFarmRole('MANAGER'),
  validateBody(updateBatchSchema),
  asyncHandler(async (req, res) => {
    res.json({ batch: await updateBatch(req.params.farmId, req.params.batchId, req.body) });
  })
);

batchesRouter.delete(
  '/:batchId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    await deleteBatch(req.params.farmId, req.params.batchId);
    res.status(204).end();
  })
);
