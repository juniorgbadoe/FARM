import { z } from 'zod';
import { roleSchema } from '../enums';

export const createFarmSchema = z.object({
  name: z.string().min(2).max(100)
});

export const addMemberSchema = z.object({
  email: z.string().email('E-mail invalide'),
  role: roleSchema.default('WORKER')
});

export type CreateFarmInput = z.infer<typeof createFarmSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
