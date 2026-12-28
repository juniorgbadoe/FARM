import Dexie, { type Table } from 'dexie';

export interface LocalBatch {
  id: string;
  farmId: string;
  houseId: string | null;
  code: string;
  breed: string;
  initialCount: number;
  currentCount: number;
  hatchDate: string;
  arrivalDate: string;
  status: string;
  isExisting?: boolean;
  updatedAt: number;
}

export interface LocalFeed {
  id: string;
  farmId: string;
  name: string;
  feedType: string;
  stockKg: number;
  minThresholdKg: number;
  unitCostPerKg: number;
  updatedAt: number;
}

export interface LocalDailyLog {
  id: string;
  farmId: string;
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
  clientUpdatedAt: string;
  synced: boolean;
}

export type SyncAction = 'CREATE_LOG' | 'DELETE_LOG' | 'RESTOCK';

export interface SyncQueueItem {
  id?: number;
  action: SyncAction;
  payload: unknown;
  createdAt: number;
}

class GoliathFarmDB extends Dexie {
  batches!: Table<LocalBatch, string>;
  feeds!: Table<LocalFeed, string>;
  dailyLogs!: Table<LocalDailyLog, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('GoliathFarmLocalDB');
    this.version(1).stores({
      batches: 'id, farmId, code',
      feeds: 'id, farmId',
      dailyLogs: 'id, batchId, date, synced',
      syncQueue: '++id, action, createdAt'
    });
  }
}

export const db = new GoliathFarmDB();
