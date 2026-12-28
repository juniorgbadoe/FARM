import { describe, expect, it } from 'vitest';
import { createBatchSchema } from './batch';
import { createPopulationMovementSchema } from './population';

describe('createPopulationMovementSchema', () => {
  it('accepte une vente complète', () => {
    const result = createPopulationMovementSchema.safeParse({
      type: 'SALE',
      quantity: 3,
      date: '2026-12-22',
      note: 'Marché du samedi'
    });
    expect(result.success).toBe(true);
  });

  it('accepte un décès ou une perte sans note', () => {
    expect(
      createPopulationMovementSchema.safeParse({ type: 'DEATH', quantity: 1, date: '2026-12-22' })
        .success
    ).toBe(true);
    expect(
      createPopulationMovementSchema.safeParse({ type: 'LOSS', quantity: 2, date: '2026-12-22' })
        .success
    ).toBe(true);
  });

  it('refuse un type inconnu, une quantité nulle ou une date invalide', () => {
    expect(
      createPopulationMovementSchema.safeParse({ type: 'DON', quantity: 1, date: '2026-12-22' })
        .success
    ).toBe(false);
    expect(
      createPopulationMovementSchema.safeParse({ type: 'SALE', quantity: 0, date: '2026-12-22' })
        .success
    ).toBe(false);
    expect(
      createPopulationMovementSchema.safeParse({ type: 'SALE', quantity: 2, date: '22/12/2026' })
        .success
    ).toBe(false);
  });
});

describe('createBatchSchema — animaux existants', () => {
  const base = { code: 'Poules pondeuses', breed: 'Poule', initialCount: 12 };

  it('accepte un groupe existant sans dates', () => {
    const result = createBatchSchema.safeParse({ ...base, existing: true });
    expect(result.success).toBe(true);
  });

  it('accepte un groupe existant avec une date de présence', () => {
    const result = createBatchSchema.safeParse({
      ...base,
      existing: true,
      arrivalDate: '2026-11-01'
    });
    expect(result.success).toBe(true);
  });

  it('exige les dates pour un nouveau lot', () => {
    expect(createBatchSchema.safeParse(base).success).toBe(false);
    expect(
      createBatchSchema.safeParse({
        ...base,
        hatchDate: '2026-12-01',
        arrivalDate: '2026-12-03'
      }).success
    ).toBe(true);
  });
});
