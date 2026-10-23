import { z } from 'zod';
import { batchStatusSchema } from '../enums';
import { isoDateSchema, positiveInt, uuidSchema } from './common';

export const createBatchSchema = z.object({
  code: z.string().min(1).max(50),
  houseId: uuidSchema.optional(),
  breed: z.string().min(2).max(50).default('Goliath'),
  initialCount: positiveInt,
  hatchDate: isoDateSchema,
  arrivalDate: isoDateSchema,
  status: batchStatusSchema.default('BROODING')
});

export const updateBatchSchema = z.object({
  code: z.string().min(1).max(50).optional(),
  houseId: uuidSchema.nullable().optional(),
  breed: z.string().min(2).max(50).optional(),
  status: batchStatusSchema.optional()
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
