import type { BatchDTO, CreateBatchInput, HouseDTO } from '@goliath/shared';
import { api } from '../config/api';
import { db, type LocalBatch } from '../db/localDB';

function toLocal(batch: BatchDTO): LocalBatch {
  return {
    id: batch.id,
    farmId: batch.farmId,
    houseId: batch.houseId,
    code: batch.code,
    breed: batch.breed,
    initialCount: batch.initialCount,
    currentCount: batch.currentCount,
    hatchDate: batch.hatchDate,
    arrivalDate: batch.arrivalDate,
    status: batch.status,
    isExisting: batch.isExisting,
    updatedAt: Date.now()
  };
}

export async function listBatches(farmId: string): Promise<BatchDTO[]> {
  try {
    const { data } = await api.get<{ batches: BatchDTO[] }>(`/farms/${farmId}/batches`);
    await db.batches.bulkPut(data.batches.map(toLocal));
    return data.batches;
  } catch (error) {
    const cached = await db.batches.where('farmId').equals(farmId).toArray();
    if (cached.length > 0) return cached as unknown as BatchDTO[];
    throw error;
  }
}

export async function getBatch(farmId: string, batchId: string): Promise<BatchDTO> {
  try {
    const { data } = await api.get<{ batch: BatchDTO }>(
      `/farms/${farmId}/batches/${batchId}`
    );
    await db.batches.put(toLocal(data.batch));
    return data.batch;
  } catch (error) {
    const cached = await db.batches.get(batchId);
    if (cached && cached.farmId === farmId) return cached as unknown as BatchDTO;
    throw error;
  }
}

export async function createBatch(
  farmId: string,
  input: CreateBatchInput
): Promise<BatchDTO> {
  const { data } = await api.post<{ batch: BatchDTO }>(`/farms/${farmId}/batches`, input);
  await db.batches.put(toLocal(data.batch));
  return data.batch;
}

export async function listHouses(farmId: string): Promise<HouseDTO[]> {
  const { data } = await api.get<{ houses: HouseDTO[] }>(`/farms/${farmId}/houses`);
  return data.houses;
}
