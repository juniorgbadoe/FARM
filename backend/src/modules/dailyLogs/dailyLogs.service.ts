import { Prisma, type DailyLog } from '@prisma/client';
import type { DailyLogInput, UpdateDailyLogInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { conflict, notFound } from '../../utils/errors';
import { serializeLog, toNumberOrZero } from '../../utils/serialize';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const dec = (value: number) => new Prisma.Decimal(value);

async function lockBatch(tx: Prisma.TransactionClient, batchId: string): Promise<void> {
  await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM "Batch" WHERE id = ${batchId}::uuid FOR UPDATE`
  );
}

async function lockFeed(tx: Prisma.TransactionClient, feedId: string): Promise<void> {
  await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM "FeedInventory" WHERE id = ${feedId}::uuid FOR UPDATE`
  );
}

export interface UpsertResult {
  status: 'created' | 'updated' | 'conflict';
  log: DailyLog;
}

/**
 * Crée ou met à jour une saisie quotidienne en appliquant les deltas
 * d'effectif et de stock de façon idempotente.
 */
export async function upsertLog(
  farmId: string,
  batchId: string,
  input: DailyLogInput
): Promise<UpsertResult> {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, batchId);

    const batch = await tx.batch.findFirst({ where: { id: batchId, farmId } });
    if (!batch) throw notFound('Lot introuvable');

    const logDate = toDate(input.date);

    let existing: DailyLog | null = null;
    if (input.id) {
      existing = await tx.dailyLog.findUnique({ where: { id: input.id } });
      if (existing && existing.batchId !== batchId) {
        throw conflict('Cet identifiant de saisie est déjà utilisé pour un autre lot');
      }
    }
    if (!existing) {
      existing = await tx.dailyLog.findUnique({
        where: { batchId_logDate: { batchId, logDate } }
      });
    }

    if (existing?.clientUpdatedAt && input.clientUpdatedAt) {
      const incoming = new Date(input.clientUpdatedAt);
      if (existing.clientUpdatedAt.getTime() > incoming.getTime()) {
        return { status: 'conflict' as const, log: existing };
      }
    }

    const newFeedId = input.feedId ?? null;
    if (newFeedId) {
      const feed = await tx.feedInventory.findFirst({ where: { id: newFeedId, farmId } });
      if (!feed) throw notFound('Stock de provende introuvable pour cette ferme');
    }

    const oldFeedId = existing?.feedId ?? null;
    const oldFeedKg = existing ? toNumberOrZero(existing.feedConsumedKg) : 0;
    const newFeedKg = newFeedId ? input.feedKg : 0;

    const mortalityDelta = input.mortality - (existing?.mortalityCount ?? 0);
    const cullingDelta = input.culling - (existing?.cullingCount ?? 0);
    const countDelta = mortalityDelta + cullingDelta;
    const nextCount = batch.currentCount - countDelta;

    if (nextCount < 0) {
      throw conflict(
        `Effectif insuffisant : le lot ne compte que ${batch.currentCount} sujets vivants`
      );
    }

    // delta de stock à soustraire (négatif = à rendre au stock)
    const feedDeltas = new Map<string, number>();
    if (oldFeedId === newFeedId) {
      if (newFeedId) feedDeltas.set(newFeedId, newFeedKg - oldFeedKg);
    } else {
      if (oldFeedId) feedDeltas.set(oldFeedId, -oldFeedKg);
      if (newFeedId) feedDeltas.set(newFeedId, newFeedKg);
    }

    const feedIds = [...feedDeltas.keys()].sort();
    for (const feedId of feedIds) await lockFeed(tx, feedId);

    for (const feedId of feedIds) {
      const feed = await tx.feedInventory.findUnique({ where: { id: feedId } });
      if (!feed) throw notFound('Stock de provende introuvable');
      const delta = feedDeltas.get(feedId) ?? 0;
      const nextStock = toNumberOrZero(feed.stockKg) - delta;
      if (nextStock < 0) {
        throw conflict(
          `Stock insuffisant pour « ${feed.name} » : ${toNumberOrZero(feed.stockKg)} kg disponibles`
        );
      }
    }

    const data = {
      logDate,
      mortalityCount: input.mortality,
      cullingCount: input.culling,
      mortalityCause: input.cause ?? null,
      feedId: newFeedId,
      feedConsumedKg: dec(newFeedKg),
      waterConsumedLiters: dec(input.waterLiters),
      avgWeightG:
        input.avgWeightG === undefined || input.avgWeightG === null
          ? null
          : dec(input.avgWeightG),
      temperatureC:
        input.temperatureC === undefined || input.temperatureC === null
          ? null
          : dec(input.temperatureC),
      vaccineDone: input.vaccineDone,
      clientUpdatedAt: input.clientUpdatedAt ? new Date(input.clientUpdatedAt) : null
    };

    let log: DailyLog;
    let status: 'created' | 'updated';

    if (existing) {
      log = await tx.dailyLog.update({ where: { id: existing.id }, data });
      status = 'updated';
    } else {
      log = await tx.dailyLog.create({
        data: {
          ...(input.id ? { id: input.id } : {}),
          batchId,
          ...data
        }
      });
      status = 'created';
    }

    if (countDelta !== 0) {
      await tx.batch.update({
        where: { id: batchId },
        data: { currentCount: nextCount }
      });
    }

    for (const feedId of feedIds) {
      const delta = feedDeltas.get(feedId) ?? 0;
      if (delta === 0) continue;
      const feed = await tx.feedInventory.findUniqueOrThrow({ where: { id: feedId } });
      await tx.feedInventory.update({
        where: { id: feedId },
        data: { stockKg: dec(toNumberOrZero(feed.stockKg) - delta) }
      });
    }

    return { status, log };
  });
}

export async function listLogs(farmId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) throw notFound('Lot introuvable');

  const logs = await prisma.dailyLog.findMany({
    where: { batchId },
    orderBy: { logDate: 'desc' }
  });
  return logs.map(serializeLog);
}

export async function updateLog(
  farmId: string,
  batchId: string,
  logId: string,
  input: UpdateDailyLogInput
): Promise<UpsertResult> {
  const current = await prisma.dailyLog.findFirst({
    where: { id: logId, batchId, batch: { farmId } }
  });
  if (!current) throw notFound('Saisie quotidienne introuvable');

  const base = serializeLog(current);
  const overrides = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined)
  );

  const merged: DailyLogInput = {
    id: current.id,
    batchId,
    date: base.date,
    mortality: base.mortality,
    culling: base.culling,
    cause: base.cause,
    feedId: base.feedId,
    feedKg: base.feedKg,
    waterLiters: base.waterLiters,
    avgWeightG: base.avgWeightG,
    temperatureC: base.temperatureC,
    vaccineDone: base.vaccineDone,
    clientUpdatedAt: new Date().toISOString(),
    ...overrides
  };

  return upsertLog(farmId, batchId, merged);
}

export async function deleteLog(
  farmId: string,
  batchId: string,
  logId: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockBatch(tx, batchId);

    const batch = await tx.batch.findFirst({ where: { id: batchId, farmId } });
    if (!batch) throw notFound('Lot introuvable');

    const log = await tx.dailyLog.findFirst({ where: { id: logId, batchId } });
    if (!log) throw notFound('Saisie quotidienne introuvable');

    if (log.feedId) await lockFeed(tx, log.feedId);

    await tx.dailyLog.delete({ where: { id: log.id } });

    await tx.batch.update({
      where: { id: batchId },
      data: {
        currentCount: batch.currentCount + log.mortalityCount + log.cullingCount
      }
    });

    if (log.feedId) {
      const feed = await tx.feedInventory.findUnique({ where: { id: log.feedId } });
      if (feed) {
        await tx.feedInventory.update({
          where: { id: feed.id },
          data: {
            stockKg: dec(toNumberOrZero(feed.stockKg) + toNumberOrZero(log.feedConsumedKg))
          }
        });
      }
    }
  });
}
