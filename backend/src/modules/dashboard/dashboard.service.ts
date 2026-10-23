import { evaluateGoliathAlerts } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { toNumberOrZero } from '../../utils/serialize';

const ACTIVE_STATUSES = ['BROODING', 'GROWING'] as const;

function ageInDays(arrivalDate: Date): number {
  const day = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((Date.now() - arrivalDate.getTime()) / day));
}

export async function getDashboard(farmId: string) {
  const [batches, feeds] = await Promise.all([
    prisma.batch.findMany({
      where: { farmId },
      include: {
        house: true,
        logs: { orderBy: { logDate: 'desc' }, take: 1 }
      }
    }),
    prisma.feedInventory.findMany({ where: { farmId } })
  ]);

  const activeBatches = batches.filter((batch) =>
    (ACTIVE_STATUSES as readonly string[]).includes(batch.status)
  );

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const mortality = await prisma.dailyLog.aggregate({
    where: { batch: { farmId }, logDate: today },
    _sum: { mortalityCount: true, cullingCount: true }
  });

  const alerts = activeBatches.flatMap((batch) => {
    const lastLog = batch.logs[0];
    const surface = batch.house ? toNumberOrZero(batch.house.surfaceSqm) : 0;
    return evaluateGoliathAlerts(
      ageInDays(batch.arrivalDate),
      batch.currentCount,
      surface,
      lastLog?.mortalityCount ?? 0
    ).map((alert) => ({
      ...alert,
      message: `[${batch.code}] ${alert.message}`
    }));
  });

  return {
    farmId,
    batches: batches.length,
    activeBatches: activeBatches.length,
    totalBirds: activeBatches.reduce((total, batch) => total + batch.currentCount, 0),
    mortalityLast24h: (mortality._sum.mortalityCount ?? 0) + (mortality._sum.cullingCount ?? 0),
    feedStockKg: feeds.reduce((total, feed) => total + toNumberOrZero(feed.stockKg), 0),
    lowStockItems: feeds.filter(
      (feed) => toNumberOrZero(feed.stockKg) <= toNumberOrZero(feed.minThresholdKg)
    ).length,
    alerts
  };
}
