import axios from 'axios';
import type { SyncResult } from '@goliath/shared';
import { api, errorMessage } from '../config/api';
import { db, type LocalDailyLog } from '../db/localDB';
import { markSynced } from '../db/syncQueue';

export interface SyncOutcome {
  synced: number;
  rejected: number;
  errors: string[];
}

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

/** Une erreur HTTP 4xx est définitive : inutile de réessayer indéfiniment. */
function isPermanentFailure(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status ?? 0;
  return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
}

let syncing = false;

export async function syncPending(): Promise<SyncOutcome> {
  const outcome: SyncOutcome = { synced: 0, rejected: 0, errors: [] };
  if (syncing) return outcome;
  syncing = true;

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
        const rejectedLogs: LocalDailyLog[] = [];

        data.results.forEach((result, index) => {
          const item = chunk[index];
          if (!item) return;
          const localLog = item.payload as LocalDailyLog;
          if (result.status === 'rejected') {
            outcome.rejected += 1;
            outcome.errors.push(result.error ?? 'Saisie refusée par le serveur');
            rejectedLogs.push(localLog);
          } else {
            outcome.synced += 1;
            void markSynced(localLog.id, result.id);
          }
        });

        for (const item of chunk) {
          if (item.id) await db.syncQueue.delete(item.id);
        }
        // Une saisie refusée ne doit pas rester « en attente » : on la retire des
        // données locales pour ne pas la faire réapparaître dans le calendrier.
        for (const log of rejectedLogs) {
          await db.dailyLogs.delete(log.id);
        }
      } catch {
        // Erreur réseau ou serveur : on garde la file pour réessayer plus tard.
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
        outcome.synced += 1;
        if (item.id) await db.syncQueue.delete(item.id);
      } catch (error) {
        if (isPermanentFailure(error)) {
          outcome.rejected += 1;
          outcome.errors.push(errorMessage(error));
          if (item.id) await db.syncQueue.delete(item.id);
        } else {
          break;
        }
      }
    }

    for (const item of restockItems) {
      const payload = item.payload as { farmId: string; feedId: string; quantityKg: number };
      try {
        await api.post(`/farms/${payload.farmId}/feed/${payload.feedId}/restock`, {
          quantityKg: payload.quantityKg
        });
        outcome.synced += 1;
        if (item.id) await db.syncQueue.delete(item.id);
      } catch (error) {
        if (isPermanentFailure(error)) {
          outcome.rejected += 1;
          outcome.errors.push(errorMessage(error));
          if (item.id) await db.syncQueue.delete(item.id);
        } else {
          break;
        }
      }
    }

    return outcome;
  } finally {
    syncing = false;
  }
}
