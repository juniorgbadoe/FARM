import type { CreateBatchInput, UpdateBatchInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { notFound } from '../../utils/errors';
import { serializeBatch } from '../../utils/serialize';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function assertHouseBelongsToFarm(farmId: string, houseId: string) {
  const house = await prisma.house.findFirst({ where: { id: houseId, farmId } });
  if (!house) throw notFound('Bâtiment introuvable pour cette ferme');
}

export async function listBatches(farmId: string) {
  const batches = await prisma.batch.findMany({
    where: { farmId },
    orderBy: { createdAt: 'desc' }
  });
  return batches.map(serializeBatch);
}

export async function getBatch(farmId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) throw notFound('Lot introuvable');
  return serializeBatch(batch);
}

export async function createBatch(farmId: string, input: CreateBatchInput) {
  if (input.houseId) await assertHouseBelongsToFarm(farmId, input.houseId);

  const batch = await prisma.batch.create({
    data: {
      farmId,
      houseId: input.houseId ?? null,
      code: input.code,
      breed: input.breed,
      initialCount: input.initialCount,
      currentCount: input.initialCount,
      hatchDate: toDate(input.hatchDate),
      arrivalDate: toDate(input.arrivalDate),
      status: input.status
    }
  });
  return serializeBatch(batch);
}

export async function updateBatch(farmId: string, batchId: string, input: UpdateBatchInput) {
  const existing = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!existing) throw notFound('Lot introuvable');

  if (input.houseId) await assertHouseBelongsToFarm(farmId, input.houseId);

  const batch = await prisma.batch.update({
    where: { id: batchId },
    data: {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.breed !== undefined ? { breed: input.breed } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.houseId !== undefined ? { houseId: input.houseId } : {})
    }
  });
  return serializeBatch(batch);
}

export async function deleteBatch(farmId: string, batchId: string) {
  const existing = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!existing) throw notFound('Lot introuvable');
  await prisma.batch.delete({ where: { id: batchId } });
}
