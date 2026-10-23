import { db, type LocalDailyLog, type SyncAction, type SyncQueueItem } from './localDB';

export async function enqueue(action: SyncAction, payload: unknown): Promise<void> {
  await db.syncQueue.add({ action, payload, createdAt: Date.now() });
}

export async function queueLog(log: LocalDailyLog): Promise<void> {
  await db.transaction('rw', db.dailyLogs, db.syncQueue, async () => {
    await db.dailyLogs.put(log);
    await db.syncQueue.add({ action: 'CREATE_LOG', payload: log, createdAt: Date.now() });
  });
}

export async function queueLogDeletion(
  farmId: string,
  batchId: string,
  logId: string
): Promise<void> {
  await db.transaction('rw', db.dailyLogs, db.syncQueue, async () => {
    await db.dailyLogs.delete(logId);
    await db.syncQueue.add({
      action: 'DELETE_LOG',
      payload: { id: logId, farmId, batchId },
      createdAt: Date.now()
    });
  });
}

export async function getPendingLogs(): Promise<SyncQueueItem[]> {
  return db.syncQueue.where('action').equals('CREATE_LOG').sortBy('createdAt');
}

export async function getPendingCount(): Promise<number> {
  return db.syncQueue.count();
}

export async function removeQueueItem(id: number): Promise<void> {
  await db.syncQueue.delete(id);
}

export async function markSynced(logId: string, serverId?: string): Promise<void> {
  const existing = await db.dailyLogs.get(logId);
  if (!existing) return;
  if (serverId && serverId !== logId) {
    await db.dailyLogs.delete(logId);
    await db.dailyLogs.put({ ...existing, id: serverId, synced: true });
  } else {
    await db.dailyLogs.update(logId, { synced: true });
  }
}
