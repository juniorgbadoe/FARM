import type { CareCategory, VaccineDTO, VaccineStatus } from '@goliath/shared';
import { api } from '../config/api';

export async function listVaccines(farmId: string, batchId: string): Promise<VaccineDTO[]> {
  const { data } = await api.get<{ vaccines: VaccineDTO[] }>(
    `/farms/${farmId}/batches/${batchId}/vaccines`
  );
  return data.vaccines;
}

export async function createVaccine(
  farmId: string,
  batchId: string,
  input: {
    diseaseName: string;
    treatmentType: CareCategory;
    dayAge: number;
    scheduledDate: string;
    notes?: string | null;
  }
): Promise<VaccineDTO> {
  const { data } = await api.post<{ vaccine: VaccineDTO }>(
    `/farms/${farmId}/batches/${batchId}/vaccines`,
    input
  );
  return data.vaccine;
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

export async function deleteVaccine(
  farmId: string,
  batchId: string,
  vaccineId: string
): Promise<void> {
  await api.delete(`/farms/${farmId}/batches/${batchId}/vaccines/${vaccineId}`);
}

export async function deleteAllVaccines(farmId: string, batchId: string): Promise<number> {
  const { data } = await api.delete<{ deleted: number }>(
    `/farms/${farmId}/batches/${batchId}/vaccines`
  );
  return data.deleted;
}
