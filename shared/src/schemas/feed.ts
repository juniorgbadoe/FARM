import { z } from 'zod';
import { feedTypeSchema } from '../enums';
import { nonNegativeNumber, positiveNumber } from './common';

export const createFeedSchema = z.object({
  name: z.string().min(2).max(100),
  feedType: feedTypeSchema,
  stockKg: nonNegativeNumber.default(0),
  minThresholdKg: nonNegativeNumber.default(100),
  unitCostPerKg: nonNegativeNumber.default(0)
});

export const updateFeedSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  feedType: feedTypeSchema.optional(),
  minThresholdKg: nonNegativeNumber.optional(),
  unitCostPerKg: nonNegativeNumber.optional()
});

export const restockFeedSchema = z.object({
  quantityKg: positiveNumber.max(100000)
});

export type CreateFeedInput = z.infer<typeof createFeedSchema>;
export type UpdateFeedInput = z.infer<typeof updateFeedSchema>;
export type RestockFeedInput = z.infer<typeof restockFeedSchema>;
