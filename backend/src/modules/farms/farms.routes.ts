import { Router } from 'express';
import { addMemberSchema, createFarmSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { addMember, createFarm, listFarms, listMembers } from './farms.service';

export const farmsRouter = Router({ mergeParams: true });

farmsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ farms: await listFarms(req.auth!.userId) });
  })
);

farmsRouter.post(
  '/',
  validateBody(createFarmSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ farm: await createFarm(req.auth!.userId, req.body) });
  })
);

farmsRouter.get(
  '/:farmId/members',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ members: await listMembers(req.params.farmId) });
  })
);

farmsRouter.post(
  '/:farmId/members',
  requireFarmRole('OWNER'),
  validateBody(addMemberSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ member: await addMember(req.params.farmId, req.body) });
  })
);
