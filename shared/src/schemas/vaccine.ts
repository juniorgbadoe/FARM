import { z } from 'zod';
import { vaccineStatusSchema } from '../enums';
import { isoDateSchema, nonNegativeInt } from './common';

export const createVaccineSchema = z.object({
  diseaseName: z.string().min(2).max(100),
  treatmentType: z.enum(['VACCINE', 'VITAMIN', 'TREATMENT']).default('VACCINE'),
  dayAge: nonNegativeInt,
  scheduledDate: isoDateSchema,
  status: vaccineStatusSchema.default('SCHEDULED'),
  notes: z.string().max(2000).optional().nullable()
});

export const updateVaccineSchema = z.object({
  status: vaccineStatusSchema.optional(),
  administeredAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(2000).nullable().optional()
});

export type CreateVaccineInput = z.infer<typeof createVaccineSchema>;
export type UpdateVaccineInput = z.infer<typeof updateVaccineSchema>;
