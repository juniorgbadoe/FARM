import { Prisma, type PopulationMovement } from '@prisma/client';
import type {
  CreatePopulationMovementInput,
  DailyLossDTO,
  PopulationGroupDTO,
  PopulationGroupDetailDTO,
  PopulationMovementDTO,
  PopulationOverviewDTO,
  PopulationSummaryDTO
} from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { conflict, notFound } from '../../utils/errors';
import { dateOnly, serializeBatch, serializeMovement } from '../../utils/serialize';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function lockBatch(tx: Prisma.TransactionClient, batchId: string): Promise<void> {
  await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM "Batch" WHERE id = ${batchId}::uuid FOR UPDATE`
  );
}

function sumMovements(
  movements: Array<{ type: string; quantity: number }>
): Pick<PopulationGroupDTO, 'sold' | 'deaths' | 'losses'> {
  let sold = 0;
  let deaths = 0;
  let losses = 0;
  for (const movement of movements) {
    if (movement.type === 'SALE') sold += movement.quantity;
    else if (movement.type === 'DEATH') deaths += movement.quantity;
    else if (movement.type === 'LOSS') losses += movement.quantity;
  }
  return { sold, deaths, losses };
}

function buildSummary(
  batch: { initialCount: number; currentCount: number },
  movements: Array<{ type: string; quantity: number }>,
  dailyMortality: number,
  dailyCulling: number
): PopulationSummaryDTO {
  const manual = sumMovements(movements);
  // Les décès et pertes incluent ceux des saisies quotidiennes pour que
  // « initial - restant » soit toujours égal au total des sorties.
  const deaths = manual.deaths + dailyMortality;
  const losses = manual.losses + dailyCulling;
  return {
    initial: batch.initialCount,
    remaining: batch.currentCount,
    sold: manual.sold,
    deaths,
    losses,
    dailyLosses: dailyMortality + dailyCulling,
    exits: manual.sold + deaths + losses
  };
}

export async function getPopulationOverview(farmId: string): Promise<PopulationOverviewDTO> {
  const batches = await prisma.batch.findMany({
    where: { farmId },
    include: {
      house: { select: { name: true } },
      movements: { select: { type: true, quantity: true } },
      logs: { select: { mortalityCount: true, cullingCount: true } }
    },
    orderBy: { createdAt: 'desc' }
  });

  const groups: PopulationGroupDTO[] = batches.map((batch) => {
    const dailyMortality = batch.logs.reduce((total, log) => total + log.mortalityCount, 0);
    const dailyCulling = batch.logs.reduce((total, log) => total + log.cullingCount, 0);
    const summary = buildSummary(batch, batch.movements, dailyMortality, dailyCulling);
    return {
      batch: serializeBatch(batch),
      houseName: batch.house?.name ?? null,
      sold: summary.sold,
      deaths: summary.deaths,
      losses: summary.losses,
      dailyLosses: summary.dailyLosses,
      exits: summary.exits
    };
  });

  // Les groupes encore présents d'abord, puis les plus récents.
  groups.sort(
    (a, b) =>
      Number(b.batch.currentCount > 0) - Number(a.batch.currentCount > 0)
  );

  const totals = groups.reduce(
    (acc, group) => ({
      groups: acc.groups + 1,
      initial: acc.initial + group.batch.initialCount,
      remaining: acc.remaining + group.batch.currentCount,
      sold: acc.sold + group.sold,
      deaths: acc.deaths + group.deaths,
      losses: acc.losses + group.losses,
      dailyLosses: acc.dailyLosses + group.dailyLosses,
      exits: acc.exits + group.exits
    }),
    {
      groups: 0,
      initial: 0,
      remaining: 0,
      sold: 0,
      deaths: 0,
      losses: 0,
      dailyLosses: 0,
      exits: 0
    } satisfies PopulationSummaryDTO & { groups: number }
  );

  return { farmId, totals, groups };
}

export async function getPopulationGroup(
  farmId: string,
  batchId: string
): Promise<PopulationGroupDetailDTO> {
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, farmId },
    include: { house: { select: { name: true } } }
  });
  if (!batch) throw notFound('Lot ou groupe introuvable');

  const [movements, logs] = await Promise.all([
    prisma.populationMovement.findMany({
      where: { batchId },
      orderBy: [{ movementDate: 'desc' }, { createdAt: 'desc' }]
    }),
    prisma.dailyLog.findMany({
      where: {
        batchId,
        OR: [{ mortalityCount: { gt: 0 } }, { cullingCount: { gt: 0 } }]
      },
      orderBy: { logDate: 'desc' },
      select: {
        id: true,
        logDate: true,
        mortalityCount: true,
        cullingCount: true,
        mortalityCause: true
      }
    })
  ]);

  const dailyLosses: DailyLossDTO[] = logs.map((log) => ({
    id: log.id,
    date: dateOnly(log.logDate),
    mortality: log.mortalityCount,
    culling: log.cullingCount,
    cause: log.mortalityCause
  }));
  const dailyMortality = dailyLosses.reduce((total, loss) => total + loss.mortality, 0);
  const dailyCulling = dailyLosses.reduce((total, loss) => total + loss.culling, 0);

  return {
    batch: serializeBatch(batch),
    houseName: batch.house?.name ?? null,
    movements: movements.map(serializeMovement),
    dailyLosses,
    summary: buildSummary(batch, movements, dailyMortality, dailyCulling)
  };
}

export interface MovementResult {
  movement: PopulationMovementDTO;
  batch: ReturnType<typeof serializeBatch>;
}

export async function createMovement(
  farmId: string,
  batchId: string,
  input: CreatePopulationMovementInput
): Promise<MovementResult> {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, batchId);

    const batch = await tx.batch.findFirst({ where: { id: batchId, farmId } });
    if (!batch) throw notFound('Lot ou groupe introuvable');

    if (input.quantity > batch.currentCount) {
      throw conflict(
        `Effectif insuffisant : il ne reste que ${batch.currentCount} sujet${
          batch.currentCount > 1 ? 's' : ''
        } dans « ${batch.code} »`
      );
    }

    const nextCount = batch.currentCount - input.quantity;
    const movement: PopulationMovement = await tx.populationMovement.create({
      data: {
        batchId,
        type: input.type,
        quantity: input.quantity,
        movementDate: toDate(input.date),
        note: input.note?.trim() || null
      }
    });
    const updated = await tx.batch.update({
      where: { id: batchId },
      data: {
        currentCount: nextCount,
        // Le groupe est clôturé quand le dernier animal est sorti.
        ...(nextCount === 0
          ? { status: input.type === 'SALE' ? ('SOLD' as const) : ('COMPLETED' as const) }
          : {})
      }
    });

    return { movement: serializeMovement(movement), batch: serializeBatch(updated) };
  });
}

/** Annule un mouvement : l'effectif est recalculé et le groupe réactivé si besoin. */
export async function deleteMovement(
  farmId: string,
  batchId: string,
  movementId: string
): Promise<MovementResult> {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, batchId);

    const batch = await tx.batch.findFirst({ where: { id: batchId, farmId } });
    if (!batch) throw notFound('Lot ou groupe introuvable');

    const movement = await tx.populationMovement.findFirst({
      where: { id: movementId, batchId }
    });
    if (!movement) throw notFound('Mouvement introuvable');

    await tx.populationMovement.delete({ where: { id: movement.id } });

    const nextCount = batch.currentCount + movement.quantity;
    const revive =
      batch.currentCount === 0 &&
      nextCount > 0 &&
      (batch.status === 'SOLD' || batch.status === 'COMPLETED');

    const updated = await tx.batch.update({
      where: { id: batchId },
      data: {
        currentCount: nextCount,
        ...(revive ? { status: 'GROWING' as const } : {})
      }
    });

    return { movement: serializeMovement(movement), batch: serializeBatch(updated) };
  });
}
