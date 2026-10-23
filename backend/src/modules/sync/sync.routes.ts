import { Router } from 'express';
import { syncPayloadSchema } from '@goliath/shared';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { syncLogs } from './sync.service';

export const syncRouter = Router();

syncRouter.post(
  '/',
  authenticate,
  validateBody(syncPayloadSchema),
  asyncHandler(async (req, res) => {
    const results = await syncLogs(req.auth!.userId, req.body);
    res.json({ results });
  })
);
