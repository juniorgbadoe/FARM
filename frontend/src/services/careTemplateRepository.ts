import type {
  CareCategory,
  CareTemplateTaskDTO,
  CreateCareTemplateTaskInput,
  UpdateCareTemplateTaskInput
} from '@goliath/shared';
import { api } from '../config/api';

export async function listCareTemplate(farmId: string): Promise<CareTemplateTaskDTO[]> {
  const { data } = await api.get<{ tasks: CareTemplateTaskDTO[] }>(
    `/farms/${farmId}/care-template`
  );
  return data.tasks;
}

export async function createCareTemplateTask(
  farmId: string,
  input: {
    dayAge: number;
    title: string;
    category: CareCategory;
    notes?: string | null;
  }
): Promise<CareTemplateTaskDTO> {
  const { data } = await api.post<{ task: CareTemplateTaskDTO }>(
    `/farms/${farmId}/care-template`,
    input satisfies CreateCareTemplateTaskInput
  );
  return data.task;
}

export async function updateCareTemplateTask(
  farmId: string,
  taskId: string,
  input: UpdateCareTemplateTaskInput
): Promise<CareTemplateTaskDTO> {
  const { data } = await api.patch<{ task: CareTemplateTaskDTO }>(
    `/farms/${farmId}/care-template/${taskId}`,
    input
  );
  return data.task;
}

export async function deleteCareTemplateTask(farmId: string, taskId: string): Promise<void> {
  await api.delete(`/farms/${farmId}/care-template/${taskId}`);
}

export async function applyCareTemplate(farmId: string, batchId: string): Promise<number> {
  const { data } = await api.post<{ added: number }>(
    `/farms/${farmId}/care-template/apply/${batchId}`
  );
  return data.added;
}
