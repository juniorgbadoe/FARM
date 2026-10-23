import type { BatchStatus, FeedType, Role, VaccineStatus } from './enums';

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

export type TreatmentType = 'VACCINE' | 'VITAMIN' | 'TREATMENT';

export const TREATMENT_TYPE_LABELS: Record<TreatmentType, string> = {
  VACCINE: 'Vaccin',
  VITAMIN: 'Vitamine',
  TREATMENT: 'Traitement'
};

export function translate<T extends string>(labels: Record<T, string>, value: string): string {
  return (labels as Record<string, string>)[value] ?? value;
}
