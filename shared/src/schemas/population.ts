import { z } from 'zod';
import { populationMovementTypeSchema } from '../enums';
import { isoDateSchema, positiveInt } from './common';

export const createPopulationMovementSchema = z.object({
  type: populationMovementTypeSchema,
  quantity: positiveInt,
  date: isoDateSchema,
  note: z.string().trim().max(255).optional().nullable()
});

export type CreatePopulationMovementInput = z.infer<typeof createPopulationMovementSchema>;
