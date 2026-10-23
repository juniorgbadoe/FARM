import type { SyncResult } from '@goliath/shared';
import { api } from '../config/api';
import { db, type LocalDailyLog } from '../db/localDB';
import { markSynced } from '../db/syncQueue';

function toPayload(log: LocalDailyLog) {
  return {
    id: log.id,
    batchId: log.batchId,
    date: log.date,
    mortality: log.mortality,
    culling: log.culling,
    cause: log.cause ?? null,
    feedId: log.feedId ?? null,
    feedKg: log.feedKg,
    waterLiters: log.waterLiters,
    avgWeightG: log.avgWeightG ?? null,
    temperatureC: log.temperatureC ?? null,
    vaccineDone: log.vaccineDone,
    clientUpdatedAt: log.clientUpdatedAt
  };
}

let syncing = false;

export async function syncPending(): Promise<{ synced: number; rejected: number }> {
  if (syncing) return { synced: 0, rejected: 0 };
  syncing = true;

  let synced = 0;
  let rejected = 0;

  try {
    const items = await db.syncQueue.orderBy('createdAt').toArray();

    const createItems = items.filter((item) => item.action === 'CREATE_LOG');
    const deleteItems = items.filter((item) => item.action === 'DELETE_LOG');
    const restockItems = items.filter((item) => item.action === 'RESTOCK');

    for (let offset = 0; offset < createItems.length; offset += 100) {
      const chunk = createItems.slice(offset, offset + 100);
      const logs = chunk.map((item) => toPayload(item.payload as LocalDailyLog));

      try {
        const { data } = await api.post<{ results: SyncResult[] }>('/sync', { logs });

        data.results.forEach((result, index) => {
          const item = chunk[index];
          if (!item) return;
          const localLog = item.payload as LocalDailyLog;
          if (result.status === 'rejected') {
            rejected += 1;
          } else {
            synced += 1;
            void markSynced(localLog.id, result.id);
          }
        });

        for (const item of chunk) {
          if (item.id) await db.syncQueue.delete(item.id);
        }
      } catch {
        break;
      }
    }

    for (const item of deleteItems) {
      const payload = item.payload as { id: string; farmId?: string; batchId?: string };
      try {
        if (payload.farmId && payload.batchId) {
          await api.delete(
            `/farms/${payload.farmId}/batches/${payload.batchId}/logs/${payload.id}`
          );
        }
        synced += 1;
        if (item.id) await db.syncQueue.delete(item.id);
      } catch {
        rejected += 1;
      }
    }

    for (const item of restockItems) {
      const payload = item.payload as { farmId: string; feedId: string; quantityKg: number };
      try {
        await api.post(`/farms/${payload.farmId}/feed/${payload.feedId}/restock`, {
          quantityKg: payload.quantityKg
        });
        synced += 1;
        if (item.id) await db.syncQueue.delete(item.id);
      } catch {
        rejected += 1;
      }
    }

    return { synced, rejected };
  } finally {
    syncing = false;
  }
}
