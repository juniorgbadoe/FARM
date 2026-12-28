import { z } from 'zod';

export const ROLES = ['OWNER', 'MANAGER', 'WORKER'] as const;
export type Role = (typeof ROLES)[number];
export const roleSchema = z.enum(ROLES);

const ROLE_RANK: Record<Role, number> = { WORKER: 1, MANAGER: 2, OWNER: 3 };

export function hasMinimumRole(actual: Role, minimum: Role): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[minimum];
}

export const BATCH_STATUSES = ['BROODING', 'GROWING', 'COMPLETED', 'SOLD'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];
export const batchStatusSchema = z.enum(BATCH_STATUSES);

export const FEED_TYPES = ['STARTER', 'GROWER', 'FINISHER', 'LAYING'] as const;
export type FeedType = (typeof FEED_TYPES)[number];
export const feedTypeSchema = z.enum(FEED_TYPES);

export const VACCINE_STATUSES = ['SCHEDULED', 'ADMINISTERED', 'SKIPPED'] as const;
export type VaccineStatus = (typeof VACCINE_STATUSES)[number];
export const vaccineStatusSchema = z.enum(VACCINE_STATUSES);

/** Catégories d'événements d'entretien (vaccins, soins, traitements, tâches libres). */
export const CARE_CATEGORIES = ['VACCINE', 'VITAMIN', 'TREATMENT', 'CARE'] as const;
export type CareCategory = (typeof CARE_CATEGORIES)[number];
export const careCategorySchema = z.enum(CARE_CATEGORIES);

/** Sorties d'effectif enregistrées pour un groupe d'animaux. */
export const POPULATION_MOVEMENT_TYPES = ['SALE', 'DEATH', 'LOSS'] as const;
export type PopulationMovementType = (typeof POPULATION_MOVEMENT_TYPES)[number];
export const populationMovementTypeSchema = z.enum(POPULATION_MOVEMENT_TYPES);
