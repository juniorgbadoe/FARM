import { Router } from 'express';
import {
  createCareTemplateTaskSchema,
  updateCareTemplateTaskSchema
} from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  applyCareTemplateToBatch,
  createCareTemplateTask,
  deleteCareTemplateTask,
  listCareTemplate,
  updateCareTemplateTask
} from './careTemplate.service';

export const careTemplateRouter = Router({ mergeParams: true });

careTemplateRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ tasks: await listCareTemplate(req.params.farmId) });
  })
);

careTemplateRouter.post(
  '/',
  requireFarmRole('MANAGER'),
  validateBody(createCareTemplateTaskSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({
      task: await createCareTemplateTask(req.params.farmId, req.body)
    });
  })
);

careTemplateRouter.post(
  '/apply/:batchId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    const added = await applyCareTemplateToBatch(req.params.farmId, req.params.batchId);
    res.json({ added });
  })
);

careTemplateRouter.patch(
  '/:taskId',
  requireFarmRole('MANAGER'),
  validateBody(updateCareTemplateTaskSchema),
  asyncHandler(async (req, res) => {
    res.json({
      task: await updateCareTemplateTask(req.params.farmId, req.params.taskId, req.body)
    });
  })
);

careTemplateRouter.delete(
  '/:taskId',
  requireFarmRole('MANAGER'),
  asyncHandler(async (req, res) => {
    await deleteCareTemplateTask(req.params.farmId, req.params.taskId);
    res.status(204).end();
  })
);
