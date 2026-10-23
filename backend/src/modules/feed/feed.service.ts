import type { CreateFeedInput, RestockFeedInput, UpdateFeedInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { conflict, notFound } from '../../utils/errors';
import { serializeFeed } from '../../utils/serialize';

export async function listFeeds(farmId: string) {
  const feeds = await prisma.feedInventory.findMany({
    where: { farmId },
    orderBy: { name: 'asc' }
  });
  return feeds.map(serializeFeed);
}

export async function createFeed(farmId: string, input: CreateFeedInput) {
  const feed = await prisma.feedInventory.create({
    data: {
      farmId,
      name: input.name,
      feedType: input.feedType,
      stockKg: input.stockKg,
      minThresholdKg: input.minThresholdKg,
      unitCostPerKg: input.unitCostPerKg
    }
  });
  return serializeFeed(feed);
}

export async function updateFeed(farmId: string, feedId: string, input: UpdateFeedInput) {
  const existing = await prisma.feedInventory.findFirst({ where: { id: feedId, farmId } });
  if (!existing) throw notFound('Stock de provende introuvable');

  const feed = await prisma.feedInventory.update({
    where: { id: feedId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.feedType !== undefined ? { feedType: input.feedType } : {}),
      ...(input.minThresholdKg !== undefined ? { minThresholdKg: input.minThresholdKg } : {}),
      ...(input.unitCostPerKg !== undefined ? { unitCostPerKg: input.unitCostPerKg } : {})
    }
  });
  return serializeFeed(feed);
}

export async function restockFeed(farmId: string, feedId: string, input: RestockFeedInput) {
  const existing = await prisma.feedInventory.findFirst({ where: { id: feedId, farmId } });
  if (!existing) throw notFound('Stock de provende introuvable');

  const feed = await prisma.feedInventory.update({
    where: { id: feedId },
    data: { stockKg: { increment: input.quantityKg } }
  });
  return serializeFeed(feed);
}

export async function deleteFeed(farmId: string, feedId: string) {
  const existing = await prisma.feedInventory.findFirst({ where: { id: feedId, farmId } });
  if (!existing) throw notFound('Stock de provende introuvable');

  const usage = await prisma.dailyLog.count({ where: { feedId } });
  if (usage > 0) throw conflict('Ce stock est utilisé par des saisies quotidiennes');

  await prisma.feedInventory.delete({ where: { id: feedId } });
}
