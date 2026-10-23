import { z } from 'zod';
import { dailyLogInputSchema } from './dailyLog';

export const MAX_SYNC_LOGS = 100;

export const syncPayloadSchema = z.object({
  logs: z
    .array(dailyLogInputSchema)
    .min(1, 'Aucune donnée à synchroniser')
    .max(MAX_SYNC_LOGS, `Maximum ${MAX_SYNC_LOGS} entrées par synchronisation`)
});

export const syncResultStatusSchema = z.enum(['created', 'updated', 'conflict', 'rejected']);
export type SyncResultStatus = z.infer<typeof syncResultStatusSchema>;

export interface SyncResult {
  id: string;
  status: SyncResultStatus;
  error?: string;
}

export type SyncPayload = z.infer<typeof syncPayloadSchema>;
