import { Router } from 'express';
import { dailyLogInputSchema, updateDailyLogSchema } from '@goliath/shared';
import { requireFarmRole } from '../../middlewares/rbac.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { deleteLog, listLogs, updateLog, upsertLog } from './dailyLogs.service';
import { serializeLog } from '../../utils/serialize';

export const dailyLogsRouter = Router({ mergeParams: true });

dailyLogsRouter.get(
  '/',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    res.json({ logs: await listLogs(req.params.farmId, req.params.batchId) });
  })
);

dailyLogsRouter.post(
  '/',
  requireFarmRole('WORKER'),
  validateBody(dailyLogInputSchema),
  asyncHandler(async (req, res) => {
    const result = await upsertLog(req.params.farmId, req.params.batchId, {
      ...req.body,
      batchId: req.params.batchId
    });
    res.status(result.status === 'created' ? 201 : 200).json({
      status: result.status,
      log: serializeLog(result.log)
    });
  })
);

dailyLogsRouter.patch(
  '/:logId',
  requireFarmRole('WORKER'),
  validateBody(updateDailyLogSchema),
  asyncHandler(async (req, res) => {
    const result = await updateLog(
      req.params.farmId,
      req.params.batchId,
      req.params.logId,
      req.body
    );
    res.json({ status: result.status, log: serializeLog(result.log) });
  })
);

dailyLogsRouter.delete(
  '/:logId',
  requireFarmRole('WORKER'),
  asyncHandler(async (req, res) => {
    await deleteLog(req.params.farmId, req.params.batchId, req.params.logId);
    res.status(204).end();
  })
);
