import type { CreateVaccineInput, UpdateVaccineInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { notFound } from '../../utils/errors';
import { serializeVaccine } from '../../utils/serialize';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function assertBatch(farmId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) throw notFound('Lot introuvable');
}

export async function listVaccines(farmId: string, batchId: string) {
  await assertBatch(farmId, batchId);
  const vaccines = await prisma.vaccinationSchedule.findMany({
    where: { batchId },
    orderBy: { scheduledDate: 'asc' }
  });
  return vaccines.map(serializeVaccine);
}

export async function createVaccine(
  farmId: string,
  batchId: string,
  input: CreateVaccineInput
) {
  await assertBatch(farmId, batchId);
  const vaccine = await prisma.vaccinationSchedule.create({
    data: {
      batchId,
      diseaseName: input.diseaseName,
      treatmentType: input.treatmentType,
      dayAge: input.dayAge,
      scheduledDate: toDate(input.scheduledDate),
      status: input.status,
      notes: input.notes ?? null
    }
  });
  return serializeVaccine(vaccine);
}

export async function updateVaccine(
  farmId: string,
  batchId: string,
  vaccineId: string,
  input: UpdateVaccineInput
) {
  await assertBatch(farmId, batchId);
  const existing = await prisma.vaccinationSchedule.findFirst({
    where: { id: vaccineId, batchId }
  });
  if (!existing) throw notFound('Événement de prophylaxie introuvable');

  let administeredAt: Date | null | undefined;
  if (input.administeredAt !== undefined) {
    administeredAt = input.administeredAt ? new Date(input.administeredAt) : null;
  } else if (input.status === 'ADMINISTERED' && !existing.administeredAt) {
    administeredAt = new Date();
  }

  const vaccine = await prisma.vaccinationSchedule.update({
    where: { id: vaccineId },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(administeredAt !== undefined ? { administeredAt } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {})
    }
  });
  return serializeVaccine(vaccine);
}

export async function deleteVaccine(farmId: string, batchId: string, vaccineId: string) {
  await assertBatch(farmId, batchId);
  const existing = await prisma.vaccinationSchedule.findFirst({
    where: { id: vaccineId, batchId }
  });
  if (!existing) throw notFound('Événement de prophylaxie introuvable');
  await prisma.vaccinationSchedule.delete({ where: { id: vaccineId } });
}

export async function deleteAllVaccines(farmId: string, batchId: string) {
  await assertBatch(farmId, batchId);
  const result = await prisma.vaccinationSchedule.deleteMany({ where: { batchId } });
  return result.count;
}
