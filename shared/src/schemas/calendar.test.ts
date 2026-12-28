import { describe, expect, it } from 'vitest';
import { calendarQuerySchema } from './calendar';

describe('calendarQuerySchema', () => {
  it('accepte une période valide', () => {
    expect(calendarQuerySchema.safeParse({ from: '2026-11-30', to: '2027-01-10' }).success).toBe(
      true
    );
  });

  it('refuse une date de début postérieure à la date de fin', () => {
    const result = calendarQuerySchema.safeParse({ from: '2026-12-10', to: '2026-12-01' });
    expect(result.success).toBe(false);
  });

  it('refuse une période de 400 jours ou plus', () => {
    expect(calendarQuerySchema.safeParse({ from: '2026-01-01', to: '2027-02-04' }).success).toBe(
      true
    );
    expect(calendarQuerySchema.safeParse({ from: '2026-01-01', to: '2027-02-05' }).success).toBe(
      false
    );
  });

  it('refuse une date mal formée', () => {
    expect(calendarQuerySchema.safeParse({ from: '2026-13-01', to: '2026-12-31' }).success).toBe(
      false
    );
    expect(calendarQuerySchema.safeParse({ from: '2026-12-01', to: 'demain' }).success).toBe(false);
  });
});
