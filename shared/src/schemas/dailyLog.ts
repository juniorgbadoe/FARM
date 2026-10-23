import { z } from 'zod';
import { isoDateSchema, nonNegativeInt, nonNegativeNumber, uuidSchema } from './common';

export const dailyLogInputSchema = z.object({
  id: uuidSchema.optional(),
  batchId: uuidSchema,
  date: isoDateSchema,
  mortality: nonNegativeInt.default(0),
  culling: nonNegativeInt.default(0),
  cause: z.string().max(255).optional().nullable(),
  feedId: uuidSchema.optional().nullable(),
  feedKg: nonNegativeNumber.default(0),
  waterLiters: nonNegativeNumber.default(0),
  avgWeightG: nonNegativeNumber.optional().nullable(),
  temperatureC: z.coerce.number().min(-20).max(60).optional().nullable(),
  vaccineDone: z.boolean().default(false),
  clientUpdatedAt: z.string().datetime().optional()
});

export const updateDailyLogSchema = dailyLogInputSchema
  .omit({ id: true, batchId: true, date: true })
  .partial();

export type DailyLogInput = z.infer<typeof dailyLogInputSchema>;
export type UpdateDailyLogInput = z.infer<typeof updateDailyLogSchema>;
