import type { VaccineDTO, VaccineStatus } from '@goliath/shared';
import { api } from '../config/api';

export async function listVaccines(farmId: string, batchId: string): Promise<VaccineDTO[]> {
  const { data } = await api.get<{ vaccines: VaccineDTO[] }>(
    `/farms/${farmId}/batches/${batchId}/vaccines`
  );
  return data.vaccines;
}

export async function updateVaccineStatus(
  farmId: string,
  batchId: string,
  vaccineId: string,
  status: VaccineStatus
): Promise<VaccineDTO> {
  const { data } = await api.patch<{ vaccine: VaccineDTO }>(
    `/farms/${farmId}/batches/${batchId}/vaccines/${vaccineId}`,
    { status }
  );
  return data.vaccine;
}
