import { useQuery } from '@tanstack/react-query';
import { listLogs } from '../services/logRepository';

export function useDailyLogs(farmId: string | null, batchId: string | null) {
  return useQuery({
    queryKey: ['logs', farmId, batchId],
    queryFn: () => listLogs(farmId as string, batchId as string),
    enabled: Boolean(farmId && batchId)
  });
}
