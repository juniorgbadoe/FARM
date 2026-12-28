import type { CareCategory, PopulationMovementType } from '@goliath/shared';
import type {
  Batch,
  DailyLog,
  FeedInventory,
  House,
  PopulationMovement,
  VaccinationSchedule
} from '@prisma/client';

type DecimalLike = { toString(): string } | number | null | undefined;

export function toNumber(value: DecimalLike): number | null {
  if (value === null || value === undefined) return null;
  return Number(value.toString());
}

export function toNumberOrZero(value: DecimalLike): number {
  return toNumber(value) ?? 0;
}

export function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function serializeHouse(house: House) {
  return {
    id: house.id,
    farmId: house.farmId,
    name: house.name,
    surfaceSqm: toNumberOrZero(house.surfaceSqm)
  };
}

export function serializeBatch(batch: Batch) {
  return {
    id: batch.id,
    farmId: batch.farmId,
    houseId: batch.houseId,
    code: batch.code,
    breed: batch.breed,
    initialCount: batch.initialCount,
    currentCount: batch.currentCount,
    hatchDate: dateOnly(batch.hatchDate),
    arrivalDate: dateOnly(batch.arrivalDate),
    status: batch.status,
    isExisting: batch.isExisting
  };
}

export function serializeFeed(feed: FeedInventory) {
  return {
    id: feed.id,
    farmId: feed.farmId,
    name: feed.name,
    feedType: feed.feedType,
    stockKg: toNumberOrZero(feed.stockKg),
    minThresholdKg: toNumberOrZero(feed.minThresholdKg),
    unitCostPerKg: toNumberOrZero(feed.unitCostPerKg)
  };
}

export function serializeLog(log: DailyLog) {
  return {
    id: log.id,
    batchId: log.batchId,
    date: dateOnly(log.logDate),
    mortality: log.mortalityCount,
    culling: log.cullingCount,
    cause: log.mortalityCause,
    feedId: log.feedId,
    feedKg: toNumberOrZero(log.feedConsumedKg),
    waterLiters: toNumberOrZero(log.waterConsumedLiters),
    avgWeightG: toNumber(log.avgWeightG),
    temperatureC: toNumber(log.temperatureC),
    vaccineDone: log.vaccineDone
  };
}

export function serializeMovement(movement: PopulationMovement) {
  return {
    id: movement.id,
    batchId: movement.batchId,
    type: movement.type as PopulationMovementType,
    quantity: movement.quantity,
    date: dateOnly(movement.movementDate),
    note: movement.note,
    createdAt: movement.createdAt.toISOString()
  };
}

export function serializeVaccine(vaccine: VaccinationSchedule) {
  return {
    id: vaccine.id,
    batchId: vaccine.batchId,
    diseaseName: vaccine.diseaseName,
    treatmentType: vaccine.treatmentType as CareCategory,
    dayAge: vaccine.dayAge,
    scheduledDate: dateOnly(vaccine.scheduledDate),
    status: vaccine.status,
    administeredAt: vaccine.administeredAt ? vaccine.administeredAt.toISOString() : null,
    notes: vaccine.notes
  };
}
