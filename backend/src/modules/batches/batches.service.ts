import type { CreateBatchInput, UpdateBatchInput } from '@goliath/shared';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { conflict, notFound } from '../../utils/errors';
import { serializeBatch, toNumberOrZero } from '../../utils/serialize';
import { applyCareTemplateToBatch } from '../careTemplate/careTemplate.service';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const todayISO = () => new Date().toISOString().slice(0, 10);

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

  const duplicate = await prisma.batch.findUnique({
    where: { farmId_code: { farmId, code: input.code } }
  });
  if (duplicate) {
    throw conflict(`Le nom « ${input.code} » est déjà utilisé par un autre lot ou groupe`);
  }

  const isExisting = input.existing === true;
  const arrivalDate = input.arrivalDate ?? todayISO();
  const hatchDate = input.hatchDate ?? arrivalDate;
  // Un groupe déjà présent démarre en croissance (les poussins démarrent en démarrage).
  const status = isExisting && input.status === 'BROODING' ? 'GROWING' : input.status;

  const batch = await prisma.batch.create({
    data: {
      farmId,
      houseId: input.houseId ?? null,
      code: input.code,
      breed: input.breed,
      initialCount: input.initialCount,
      currentCount: input.initialCount,
      hatchDate: toDate(hatchDate),
      arrivalDate: toDate(arrivalDate),
      status,
      isExisting
    }
  });
  // Le calendrier d'entretien du modèle de la ferme est copié dans le nouveau lot.
  // Un groupe d'animaux déjà présents ne reçoit pas le protocole poussins par défaut.
  if (!isExisting) await applyCareTemplateToBatch(farmId, batch.id);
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
  await prisma.$transaction(async (tx) => {
    const existing = await tx.batch.findFirst({ where: { id: batchId, farmId } });
    if (!existing) throw notFound('Lot introuvable');

    // Les saisies du lot sont supprimées en cascade : la provende déjà consommée
    // doit être rendue aux stocks concernés pour ne pas fausser l'inventaire.
    const logs = await tx.dailyLog.findMany({
      where: { batchId, feedId: { not: null } },
      select: { feedId: true, feedConsumedKg: true }
    });
    const totals = new Map<string, number>();
    for (const log of logs) {
      if (!log.feedId) continue;
      const amount = toNumberOrZero(log.feedConsumedKg);
      if (amount > 0) totals.set(log.feedId, (totals.get(log.feedId) ?? 0) + amount);
    }

    const feedIds = [...totals.keys()].sort();
    for (const feedId of feedIds) {
      await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT id FROM "FeedInventory" WHERE id = ${feedId}::uuid FOR UPDATE`
      );
    }

    await tx.batch.delete({ where: { id: batchId } });

    for (const feedId of feedIds) {
      const amount = totals.get(feedId) ?? 0;
      const feed = await tx.feedInventory.findFirst({ where: { id: feedId, farmId } });
      if (!feed || amount <= 0) continue;
      await tx.feedInventory.update({
        where: { id: feedId },
        data: { stockKg: { increment: amount } }
      });
    }
  });
}
