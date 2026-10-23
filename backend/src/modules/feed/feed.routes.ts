import { Router } from 'express';
import { createFeedSchema, restockFeedSchema, updateFeedSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createFeed,
  deleteFeed,
  listFeeds,
  restockFeed,
  updateFeed
} from './feed.service';

export const feedRouter = Router({ mergeParams: true });

feedRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ feeds: await listFeeds(req.params.farmId) });
  })
);

feedRouter.post(
  '/',
  requireFarmRole('MANAGER'),
  validateBody(createFeedSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ feed: await createFeed(req.params.farmId, req.body) });
  })
);

feedRouter.patch(
  '/:feedId',
  requireFarmRole('MANAGER'),
  validateBody(updateFeedSchema),
  asyncHandler(async (req, res) => {
    res.json({ feed: await updateFeed(req.params.farmId, req.params.feedId, req.body) });
  })
);

feedRouter.post(
  '/:feedId/restock',
  requireFarmRole('MANAGER'),
  validateBody(restockFeedSchema),
  asyncHandler(async (req, res) => {
    res.json({ feed: await restockFeed(req.params.farmId, req.params.feedId, req.body) });
  })
);

feedRouter.delete(
  '/:feedId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    await deleteFeed(req.params.farmId, req.params.feedId);
    res.status(204).end();
  })
);
