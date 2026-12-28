import type {
  BatchStatus,
  CareCategory,
  FeedType,
  PopulationMovementType,
  Role,
  VaccineStatus
} from '../enums';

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
  isExisting: boolean;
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
  treatmentType: CareCategory;
  dayAge: number;
  scheduledDate: string;
  status: VaccineStatus;
  administeredAt: string | null;
  notes: string | null;
}

export interface CareTemplateTaskDTO {
  id: string;
  farmId: string;
  dayAge: number;
  title: string;
  category: CareCategory;
  notes: string | null;
}

/** Sortie d'effectif enregistrée manuellement (vente, décès, perte). */
export interface PopulationMovementDTO {
  id: string;
  batchId: string;
  type: PopulationMovementType;
  quantity: number;
  date: string;
  note: string | null;
  createdAt: string;
}

export interface PopulationSummaryDTO {
  initial: number;
  remaining: number;
  sold: number;
  /** Nombre cumulé de décès (mouvements « décès » + mortalité des saisies quotidiennes). */
  deaths: number;
  /** Nombre cumulé de pertes (mouvements « perte » + éliminations des saisies quotidiennes). */
  losses: number;
  /** Part des décès et pertes provenant des saisies quotidiennes. */
  dailyLosses: number;
  exits: number;
}

export interface PopulationGroupDTO {
  batch: BatchDTO;
  houseName: string | null;
  sold: number;
  deaths: number;
  losses: number;
  dailyLosses: number;
  exits: number;
}

export interface PopulationOverviewDTO {
  farmId: string;
  totals: PopulationSummaryDTO & { groups: number };
  groups: PopulationGroupDTO[];
}

export interface DailyLossDTO {
  id: string;
  date: string;
  mortality: number;
  culling: number;
  cause: string | null;
}

export interface PopulationGroupDetailDTO {
  batch: BatchDTO;
  houseName: string | null;
  movements: PopulationMovementDTO[];
  dailyLosses: DailyLossDTO[];
  summary: PopulationSummaryDTO;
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

export type CalendarEventKind = 'VACCINE' | 'LOG' | 'ARRIVAL' | 'HATCH';

interface CalendarEventBase {
  id: string;
  date: string;
  batchId: string;
  batchCode: string;
}

export interface CalendarVaccineEvent extends CalendarEventBase {
  kind: 'VACCINE';
  vaccine: VaccineDTO;
}

export interface CalendarLogEvent extends CalendarEventBase {
  kind: 'LOG';
  log: DailyLogDTO;
}

export interface CalendarBatchEvent extends CalendarEventBase {
  kind: 'ARRIVAL' | 'HATCH';
  initialCount: number;
  /** Groupe d'animaux déjà présents : l'arrivée correspond à sa date d'enregistrement. */
  isExisting?: boolean;
}

export type CalendarEventDTO = CalendarVaccineEvent | CalendarLogEvent | CalendarBatchEvent;

export interface CalendarDTO {
  farmId: string;
  from: string;
  to: string;
  events: CalendarEventDTO[];
}
