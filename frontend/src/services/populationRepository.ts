import type {
  CreatePopulationMovementInput,
  PopulationGroupDetailDTO,
  PopulationMovementDTO,
  PopulationOverviewDTO
} from '@goliath/shared';
import { api } from '../config/api';

export async function getPopulationOverview(farmId: string): Promise<PopulationOverviewDTO> {
  const { data } = await api.get<PopulationOverviewDTO>(`/farms/${farmId}/population`);
  return data;
}

export async function getPopulationGroup(
  farmId: string,
  batchId: string
): Promise<PopulationGroupDetailDTO> {
  const { data } = await api.get<PopulationGroupDetailDTO>(
    `/farms/${farmId}/population/${batchId}`
  );
  return data;
}

export interface MovementResult {
  movement: PopulationMovementDTO;
  batch: PopulationGroupDetailDTO['batch'];
}

export async function createPopulationMovement(
  farmId: string,
  batchId: string,
  input: CreatePopulationMovementInput
): Promise<MovementResult> {
  const { data } = await api.post<MovementResult>(
    `/farms/${farmId}/population/${batchId}/movements`,
    input
  );
  return data;
}

export async function deletePopulationMovement(
  farmId: string,
  batchId: string,
  movementId: string
): Promise<void> {
  await api.delete(`/farms/${farmId}/population/${batchId}/movements/${movementId}`);
}
