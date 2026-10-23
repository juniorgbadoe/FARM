import { useQuery } from '@tanstack/react-query';
import { listBatches } from '../services/batchRepository';

export function useBatches(farmId: string | null) {
  return useQuery({
    queryKey: ['batches', farmId],
    queryFn: () => listBatches(farmId as string),
    enabled: Boolean(farmId)
  });
}
