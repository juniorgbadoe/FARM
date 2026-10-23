import { describe, expect, it } from 'vitest';
import {
  computeDensity,
  computeFcr,
  computeMortalityRate,
  evaluateGoliathAlerts
} from './goliathMetrics';

describe('goliathMetrics', () => {
  it('calcule la densité et protège contre une surface nulle', () => {
    expect(computeDensity(100, 5)).toBe(20);
    expect(computeDensity(100, 0)).toBe(0);
  });

  it('calcule le taux de mortalité', () => {
    expect(computeMortalityRate(5, 1000)).toBeCloseTo(0.5);
    expect(computeMortalityRate(5, 0)).toBe(0);
  });

  it('calcule le FCR', () => {
    expect(computeFcr(120, 60)).toBe(2);
    expect(computeFcr(120, 0)).toBeNull();
  });

  it('alerte en sur-densité de démarrage', () => {
    const alerts = evaluateGoliathAlerts(10, 500, 10, 0);
    expect(alerts.some((a) => a.title.includes('poussinier'))).toBe(true);
  });

  it('alerte en sur-densité de finition', () => {
    const alerts = evaluateGoliathAlerts(70, 100, 10, 0);
    expect(alerts.some((a) => a.title.includes('finition'))).toBe(true);
  });

  it('alerte sur un pic de mortalité', () => {
    const alerts = evaluateGoliathAlerts(30, 1000, 100, 10);
    expect(alerts.some((a) => a.title.includes('mortalité'))).toBe(true);
  });

  it('ne produit aucune alerte en conditions normales', () => {
    expect(evaluateGoliathAlerts(20, 200, 10, 1)).toHaveLength(0);
  });
});
