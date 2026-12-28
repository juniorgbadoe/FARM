import {
  GOLIATH_CARE_PROTOCOL,
  type CareCategory,
  type CareTemplateTaskDTO,
  type CreateCareTemplateTaskInput,
  type UpdateCareTemplateTaskInput
} from '@goliath/shared';
import type { CareTemplateTask } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { notFound } from '../../utils/errors';

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function serializeTask(task: CareTemplateTask): CareTemplateTaskDTO {
  return {
    id: task.id,
    farmId: task.farmId,
    dayAge: task.dayAge,
    title: task.title,
    category: task.category as CareCategory,
    notes: task.notes
  };
}

/**
 * Crée le modèle standard Goliath pour une ferme qui n'en a encore jamais reçu.
 * Le drapeau `careTemplateSeeded` empêche de recréer le modèle si l'éleveur
 * supprime volontairement toutes les étapes.
 */
export async function ensureCareTemplate(farmId: string): Promise<void> {
  const farm = await prisma.farm.findUnique({
    where: { id: farmId },
    select: { id: true, careTemplateSeeded: true }
  });
  if (!farm) throw notFound('Ferme introuvable');
  if (farm.careTemplateSeeded) return;

  await prisma.$transaction(async (tx) => {
    const fresh = await tx.farm.findUnique({
      where: { id: farmId },
      select: { careTemplateSeeded: true }
    });
    if (!fresh || fresh.careTemplateSeeded) return;

    await tx.careTemplateTask.createMany({
      data: GOLIATH_CARE_PROTOCOL.map((step) => ({
        farmId,
        dayAge: step.dayAge,
        title: step.title,
        category: step.category,
        notes: step.notes ?? null
      }))
    });
    await tx.farm.update({
      where: { id: farmId },
      data: { careTemplateSeeded: true }
    });
  });
}

export async function listCareTemplate(farmId: string): Promise<CareTemplateTaskDTO[]> {
  await ensureCareTemplate(farmId);
  const tasks = await prisma.careTemplateTask.findMany({
    where: { farmId },
    orderBy: [{ dayAge: 'asc' }, { createdAt: 'asc' }]
  });
  return tasks.map(serializeTask);
}

export async function createCareTemplateTask(
  farmId: string,
  input: CreateCareTemplateTaskInput
): Promise<CareTemplateTaskDTO> {
  await ensureCareTemplate(farmId);
  const task = await prisma.careTemplateTask.create({
    data: {
      farmId,
      dayAge: input.dayAge,
      title: input.title,
      category: input.category,
      notes: input.notes ?? null
    }
  });
  return serializeTask(task);
}

export async function updateCareTemplateTask(
  farmId: string,
  taskId: string,
  input: UpdateCareTemplateTaskInput
): Promise<CareTemplateTaskDTO> {
  const existing = await prisma.careTemplateTask.findFirst({
    where: { id: taskId, farmId }
  });
  if (!existing) throw notFound('Étape du modèle introuvable');

  const task = await prisma.careTemplateTask.update({
    where: { id: taskId },
    data: {
      ...(input.dayAge !== undefined ? { dayAge: input.dayAge } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {})
    }
  });
  return serializeTask(task);
}

export async function deleteCareTemplateTask(farmId: string, taskId: string): Promise<void> {
  const existing = await prisma.careTemplateTask.findFirst({
    where: { id: taskId, farmId }
  });
  if (!existing) throw notFound('Étape du modèle introuvable');
  await prisma.careTemplateTask.delete({ where: { id: taskId } });
}

/**
 * Copie les étapes du modèle de la ferme dans un lot, en ignorant celles
 * déjà présentes (même jour et même titre). Retourne le nombre d'ajouts.
 */
export async function applyCareTemplateToBatch(
  farmId: string,
  batchId: string
): Promise<number> {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) throw notFound('Lot introuvable');

  const tasks = await listCareTemplate(farmId);
  if (tasks.length === 0) return 0;

  const existing = await prisma.vaccinationSchedule.findMany({
    where: { batchId },
    select: { dayAge: true, diseaseName: true }
  });
  const key = (dayAge: number, title: string) => `${dayAge}|${title.trim().toLowerCase()}`;
  const existingKeys = new Set(existing.map((item) => key(item.dayAge, item.diseaseName)));

  const data = tasks
    .filter((task) => !existingKeys.has(key(task.dayAge, task.title)))
    .map((task) => ({
      batchId,
      diseaseName: task.title,
      treatmentType: task.category,
      dayAge: task.dayAge,
      scheduledDate: addDays(batch.arrivalDate, task.dayAge),
      notes: task.notes
    }));

  if (data.length === 0) return 0;
  await prisma.vaccinationSchedule.createMany({ data });
  return data.length;
}
