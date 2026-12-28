import { z } from 'zod';
import { careCategorySchema } from '../enums';
import { nonNegativeInt } from './common';

export const createCareTemplateTaskSchema = z.object({
  dayAge: nonNegativeInt,
  title: z.string().trim().min(2, 'Titre trop court').max(120),
  category: careCategorySchema.default('CARE'),
  notes: z.string().max(2000).optional().nullable()
});

export const updateCareTemplateTaskSchema = createCareTemplateTaskSchema.partial();

export type CreateCareTemplateTaskInput = z.infer<typeof createCareTemplateTaskSchema>;
export type UpdateCareTemplateTaskInput = z.infer<typeof updateCareTemplateTaskSchema>;
