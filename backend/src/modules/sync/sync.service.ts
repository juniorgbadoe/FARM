import type { SyncPayload, SyncResult } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import { upsertLog } from '../dailyLogs/dailyLogs.service';

export async function syncLogs(userId: string, payload: SyncPayload): Promise<SyncResult[]> {
  const batchIds = [...new Set(payload.logs.map((log) => log.batchId))];
  const batches = await prisma.batch.findMany({
    where: { id: { in: batchIds } },
    select: { id: true, farmId: true }
  });
  const batchFarm = new Map(batches.map((batch) => [batch.id, batch.farmId]));

  const farmIds = [...new Set(batches.map((batch) => batch.farmId))];
  const memberships = await prisma.farmMember.findMany({
    where: { userId, farmId: { in: farmIds } },
    select: { farmId: true }
  });
  const allowedFarms = new Set(memberships.map((member) => member.farmId));

  const results: SyncResult[] = [];

  for (const log of payload.logs) {
    const resultId = log.id ?? `${log.batchId}:${log.date}`;
    const farmId = batchFarm.get(log.batchId);

    if (!farmId) {
      results.push({ id: resultId, status: 'rejected', error: 'Lot introuvable' });
      continue;
    }
    if (!allowedFarms.has(farmId)) {
      results.push({ id: resultId, status: 'rejected', error: 'Accès à cette ferme refusé' });
      continue;
    }

    try {
      const result = await upsertLog(farmId, log.batchId, log);
      results.push({ id: result.log.id, status: result.status });
    } catch (error) {
      results.push({
        id: resultId,
        status: 'rejected',
        error: error instanceof AppError ? error.message : 'Échec de la synchronisation'
      });
    }
  }

  return results;
}
