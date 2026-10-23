import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
  .max(128);

export const registerSchema = z.object({
  email: z.string().email('E-mail invalide').max(255),
  password: passwordSchema,
  name: z.string().min(2).max(100),
  farmName: z.string().min(2).max(100).optional()
});

export const loginSchema = z.object({
  email: z.string().email('E-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis')
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
