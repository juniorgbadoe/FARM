import type { CreateFeedInput, FeedDTO } from '@goliath/shared';
import { api } from '../config/api';
import { db, type LocalFeed } from '../db/localDB';
import { enqueue } from '../db/syncQueue';
import { syncPending } from './syncRepository';

function toLocal(feed: FeedDTO): LocalFeed {
  return { ...feed, updatedAt: Date.now() };
}

export async function listFeeds(farmId: string): Promise<FeedDTO[]> {
  try {
    const { data } = await api.get<{ feeds: FeedDTO[] }>(`/farms/${farmId}/feed`);
    await db.feeds.bulkPut(data.feeds.map(toLocal));
    return data.feeds;
  } catch (error) {
    const cached = await db.feeds.where('farmId').equals(farmId).toArray();
    if (cached.length > 0) return cached as unknown as FeedDTO[];
    throw error;
  }
}

export async function createFeed(farmId: string, input: CreateFeedInput): Promise<FeedDTO> {
  const { data } = await api.post<{ feed: FeedDTO }>(`/farms/${farmId}/feed`, input);
  await db.feeds.put(toLocal(data.feed));
  return data.feed;
}

export async function restockFeed(
  farmId: string,
  feedId: string,
  quantityKg: number
): Promise<void> {
  const local = await db.feeds.get(feedId);
  if (local) {
    await db.feeds.update(feedId, {
      stockKg: local.stockKg + quantityKg,
      updatedAt: Date.now()
    });
  }
  await enqueue('RESTOCK', { farmId, feedId, quantityKg });

  if (navigator.onLine) {
    try {
      const { data } = await api.post<{ feed: FeedDTO }>(
        `/farms/${farmId}/feed/${feedId}/restock`,
        { quantityKg }
      );
      await db.feeds.put(toLocal(data.feed));
      const queue = await db.syncQueue
        .where('action')
        .equals('RESTOCK')
        .filter((item) => {
          const payload = item.payload as { feedId?: string; quantityKg?: number };
          return payload.feedId === feedId && payload.quantityKg === quantityKg;
        })
        .first();
      if (queue?.id) await db.syncQueue.delete(queue.id);
    } catch {
      await syncPending();
    }
  }
}
