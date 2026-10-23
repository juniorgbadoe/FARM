import { describe, expect, it } from 'vitest';
import { dateOnly, toNumber, toNumberOrZero } from '../src/utils/serialize';

describe('serialize', () => {
  it('convertit une date en YYYY-MM-DD UTC', () => {
    expect(dateOnly(new Date('2026-05-12T00:00:00.000Z'))).toBe('2026-05-12');
  });

  it('convertit les décimaux Prisma en nombres', () => {
    const decimal = { toString: () => '12.50' };
    expect(toNumber(decimal)).toBe(12.5);
    expect(toNumber(null)).toBeNull();
    expect(toNumberOrZero(undefined)).toBe(0);
  });
});
