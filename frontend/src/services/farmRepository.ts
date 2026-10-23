import type { FarmDTO } from '@goliath/shared';
import { api } from '../config/api';

export async function listFarms(): Promise<FarmDTO[]> {
  const { data } = await api.get<{ farms: FarmDTO[] }>('/farms');
  return data.farms;
}

export async function createFarm(name: string): Promise<FarmDTO> {
  const { data } = await api.post<{ farm: FarmDTO }>('/farms', { name });
  return data.farm;
}
