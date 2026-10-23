import type { BatchStatus, FeedType, Role, VaccineStatus } from '../enums';

export interface FarmDTO {
  id: string;
  name: string;
  role: Role;
}

export interface HouseDTO {
  id: string;
  farmId: string;
  name: string;
  surfaceSqm: number;
}

export interface BatchDTO {
  id: string;
  farmId: string;
  houseId: string | null;
  code: string;
  breed: string;
  initialCount: number;
  currentCount: number;
  hatchDate: string;
  arrivalDate: string;
  status: BatchStatus;
}

export interface FeedDTO {
  id: string;
  farmId: string;
  name: string;
  feedType: FeedType;
  stockKg: number;
  minThresholdKg: number;
  unitCostPerKg: number;
}

export interface DailyLogDTO {
  id: string;
  batchId: string;
  date: string;
  mortality: number;
  culling: number;
  cause: string | null;
  feedId: string | null;
  feedKg: number;
  waterLiters: number;
  avgWeightG: number | null;
  temperatureC: number | null;
  vaccineDone: boolean;
}

export interface VaccineDTO {
  id: string;
  batchId: string;
  diseaseName: string;
  treatmentType: string;
  dayAge: number;
  scheduledDate: string;
  status: VaccineStatus;
  administeredAt: string | null;
  notes: string | null;
}

export interface DashboardDTO {
  farmId: string;
  batches: number;
  activeBatches: number;
  totalBirds: number;
  mortalityLast24h: number;
  feedStockKg: number;
  lowStockItems: number;
  alerts: Array<{ type: 'DANGER' | 'WARNING' | 'INFO'; title: string; message: string }>;
}
