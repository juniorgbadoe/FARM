import type { DashboardDTO } from '@goliath/shared';
import { api } from '../config/api';

export async function getDashboard(farmId: string): Promise<DashboardDTO> {
  const { data } = await api.get<DashboardDTO>(`/farms/${farmId}/dashboard`);
  return data;
}
