import type {
  BatchStatus,
  CareCategory,
  FeedType,
  PopulationMovementType,
  Role,
  VaccineStatus
} from './enums';

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Propriétaire',
  MANAGER: 'Gestionnaire',
  WORKER: 'Ouvrier'
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  BROODING: 'Démarrage',
  GROWING: 'Croissance',
  COMPLETED: 'Terminé',
  SOLD: 'Vendu'
};

export const FEED_TYPE_LABELS: Record<FeedType, string> = {
  STARTER: 'Démarrage',
  GROWER: 'Croissance',
  FINISHER: 'Finition',
  LAYING: 'Ponte'
};

export const VACCINE_STATUS_LABELS: Record<VaccineStatus, string> = {
  SCHEDULED: 'Planifié',
  ADMINISTERED: 'Administré',
  SKIPPED: 'Ignoré'
};

export type TreatmentType = CareCategory;

export const TREATMENT_TYPE_LABELS: Record<CareCategory, string> = {
  VACCINE: 'Vaccin',
  VITAMIN: 'Vitamine',
  TREATMENT: 'Traitement',
  CARE: 'Entretien'
};

export const POPULATION_MOVEMENT_LABELS: Record<PopulationMovementType, string> = {
  SALE: 'Vente',
  DEATH: 'Décès',
  LOSS: 'Perte'
};

export function translate<T extends string>(labels: Record<T, string>, value: string): string {
  return (labels as Record<string, string>)[value] ?? value;
}
