import { z } from 'zod';
import { batchStatusSchema } from '../enums';
import { isoDateSchema, positiveInt, uuidSchema } from './common';

export const createBatchSchema = z
  .object({
    code: z.string().trim().min(1).max(50),
    houseId: uuidSchema.optional(),
    breed: z.string().trim().min(2).max(50).default('Goliath'),
    initialCount: positiveInt,
    hatchDate: isoDateSchema.optional(),
    arrivalDate: isoDateSchema.optional(),
    status: batchStatusSchema.default('BROODING'),
    /** Groupe d'animaux déjà présents à la ferme : dates facultatives, pas de modèle d'entretien. */
    existing: z.boolean().optional()
  })
  .superRefine((value, ctx) => {
    if (value.existing) return;
    if (!value.hatchDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['hatchDate'],
        message: 'Date d’éclosion requise'
      });
    }
    if (!value.arrivalDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['arrivalDate'],
        message: 'Date d’arrivée requise'
      });
    }
  });

export const updateBatchSchema = z.object({
  code: z.string().trim().min(1).max(50).optional(),
  houseId: uuidSchema.nullable().optional(),
  breed: z.string().trim().min(2).max(50).optional(),
  status: batchStatusSchema.optional()
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
