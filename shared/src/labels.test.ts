import { describe, expect, it } from 'vitest';
import {
  BATCH_STATUSES,
  FEED_TYPES,
  ROLES,
  VACCINE_STATUSES,
  type BatchStatus,
  type FeedType,
  type Role,
  type VaccineStatus
} from './enums';
import {
  BATCH_STATUS_LABELS,
  FEED_TYPE_LABELS,
  ROLE_LABELS,
  TREATMENT_TYPE_LABELS,
  VACCINE_STATUS_LABELS,
  translate
} from './labels';

describe('libellés français', () => {
  it('couvre tous les rôles', () => {
    for (const role of ROLES) {
      expect(ROLE_LABELS[role as Role]).toBeTruthy();
    }
  });

  it('couvre tous les statuts de lot', () => {
    for (const status of BATCH_STATUSES) {
      expect(BATCH_STATUS_LABELS[status as BatchStatus]).toBeTruthy();
    }
  });

  it('couvre tous les types d’aliment', () => {
    for (const type of FEED_TYPES) {
      expect(FEED_TYPE_LABELS[type as FeedType]).toBeTruthy();
    }
  });

  it('couvre tous les statuts de prophylaxie', () => {
    for (const status of VACCINE_STATUSES) {
      expect(VACCINE_STATUS_LABELS[status as VaccineStatus]).toBeTruthy();
    }
  });

  it('couvre les types de traitement', () => {
    expect(TREATMENT_TYPE_LABELS.VACCINE).toBe('Vaccin');
    expect(TREATMENT_TYPE_LABELS.VITAMIN).toBe('Vitamine');
    expect(TREATMENT_TYPE_LABELS.TREATMENT).toBe('Traitement');
  });

  it('retombe sur la valeur brute si inconnue', () => {
    expect(translate(ROLE_LABELS, 'UNKNOWN')).toBe('UNKNOWN');
  });
});
