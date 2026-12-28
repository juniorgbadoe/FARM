import type { DailyLogDTO } from '@goliath/shared';
import { api } from '../config/api';
import { db, type LocalDailyLog } from '../db/localDB';
import { queueLog, queueLogDeletion } from '../db/syncQueue';
import { syncPending } from './syncRepository';

export interface SaveLogInput {
  batchId: string;
  date: string;
  mortality: number;
  culling: number;
  cause?: string | null;
  feedId?: string | null;
  feedKg: number;
  waterLiters: number;
  avgWeightG?: number | null;
  temperatureC?: number | null;
  vaccineDone: boolean;
}

function toLocal(farmId: string, log: DailyLogDTO): LocalDailyLog {
  return {
    id: log.id,
    farmId,
    batchId: log.batchId,
    date: log.date,
    mortality: log.mortality,
    culling: log.culling,
    cause: log.cause,
    feedId: log.feedId,
    feedKg: log.feedKg,
    waterLiters: log.waterLiters,
    avgWeightG: log.avgWeightG,
    temperatureC: log.temperatureC,
    vaccineDone: log.vaccineDone,
    clientUpdatedAt: new Date().toISOString(),
    synced: true
  };
}

export async function listLogs(farmId: string, batchId: string): Promise<LocalDailyLog[]> {
  try {
    const { data } = await api.get<{ logs: DailyLogDTO[] }>(
      `/farms/${farmId}/batches/${batchId}/logs`
    );
    const local = data.logs.map((log) => toLocal(farmId, log));
    await db.dailyLogs.bulkPut(local);
    return local.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    const cached = await db.dailyLogs.where('batchId').equals(batchId).toArray();
    if (cached.length > 0) return cached.sort((a, b) => b.date.localeCompare(a.date));
    throw error;
  }
}

export async function saveLog(farmId: string, input: SaveLogInput): Promise<LocalDailyLog> {
  const log: LocalDailyLog = {
    id: crypto.randomUUID(),
    farmId,
    batchId: input.batchId,
    date: input.date,
    mortality: input.mortality,
    culling: input.culling,
    cause: input.cause ?? null,
    feedId: input.feedId ?? null,
    feedKg: input.feedKg,
    waterLiters: input.waterLiters,
    avgWeightG: input.avgWeightG ?? null,
    temperatureC: input.temperatureC ?? null,
    vaccineDone: input.vaccineDone,
    clientUpdatedAt: new Date().toISOString(),
    synced: false
  };

  await queueLog(log);

  if (navigator.onLine) {
    const outcome = await syncPending();
    const saved = await db.dailyLogs.get(log.id);
    if (!saved) {
      // Le serveur a refusé la saisie (stock ou effectif insuffisant, etc.) :
      // on remonte l'erreur pour ne pas laisser croire qu'elle est enregistrée.
      throw new Error(outcome.errors[0] ?? 'Saisie refusée par le serveur');
    }
    return saved;
  }

  return log;
}

export async function deleteLog(
  farmId: string,
  batchId: string,
  logId: string
): Promise<void> {
  await queueLogDeletion(farmId, batchId, logId);

  if (navigator.onLine) {
    try {
      await api.delete(`/farms/${farmId}/batches/${batchId}/logs/${logId}`);
      await db.syncQueue
        .where('action')
        .equals('DELETE_LOG')
        .filter((item) => (item.payload as { id?: string }).id === logId)
        .delete();
    } catch {
      await syncPending();
    }
  }
}
