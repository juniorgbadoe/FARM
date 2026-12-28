import { z } from 'zod';
import { isoDateSchema } from './common';

const MAX_RANGE_DAYS = 400;

export const calendarQuerySchema = z
  .object({
    from: isoDateSchema,
    to: isoDateSchema
  })
  .refine((value) => value.from <= value.to, {
    message: 'La date de début doit précéder la date de fin',
    path: ['to']
  })
  .refine(
    (value) =>
      (Date.parse(`${value.to}T00:00:00.000Z`) - Date.parse(`${value.from}T00:00:00.000Z`)) /
        (24 * 60 * 60 * 1000) <
      MAX_RANGE_DAYS,
    { message: `Période maximale de ${MAX_RANGE_DAYS} jours`, path: ['to'] }
  );

export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
