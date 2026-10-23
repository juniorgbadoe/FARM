import { z } from 'zod';

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format YYYY-MM-DD');

export const uuidSchema = z.string().uuid('UUID invalide');

export const positiveNumber = z.coerce.number().positive();
export const nonNegativeNumber = z.coerce.number().nonnegative();
export const nonNegativeInt = z.coerce.number().int().nonnegative();
export const positiveInt = z.coerce.number().int().positive();
