import { z } from 'zod';
import { positiveNumber } from './common';

export const createHouseSchema = z.object({
  name: z.string().min(2).max(100),
  surfaceSqm: positiveNumber.max(100000)
});

export const updateHouseSchema = createHouseSchema.partial();

export type CreateHouseInput = z.infer<typeof createHouseSchema>;
export type UpdateHouseInput = z.infer<typeof updateHouseSchema>;
