import { describe, expect, it } from 'vitest';
import {
  calculateBudgetUtilization,
  calculateRemainingBudget,
  getBudgetStatus,
} from '@/engines/budget/budget';

describe('calculateBudgetUtilization', () => {
  it('returns null when there is no budget and a percentage otherwise', () => {
    expect(calculateBudgetUtilization(0, 0)).toBeNull();
    expect(calculateBudgetUtilization(0, 500)).toBeNull();
    expect(calculateBudgetUtilization(1_000, 0)).toBe(0);
    expect(calculateBudgetUtilization(1_000, 500)).toBe(50);
    expect(calculateBudgetUtilization(3, 1)).toBeCloseTo(33.333, 2);
  });

  it('reports overspending above 100 instead of clamping', () => {
    expect(calculateBudgetUtilization(1_000, 1_200)).toBe(120);
  });
});

describe('calculateRemainingBudget', () => {
  it('returns allocated minus spent, including negative remainders', () => {
    expect(calculateRemainingBudget(1_000, 300)).toBe(700);
    expect(calculateRemainingBudget(1_000, 1_000)).toBe(0);
    expect(calculateRemainingBudget(1_000, 1_500)).toBe(-500);
    expect(calculateRemainingBudget(0, 100)).toBe(-100);
  });
});

describe('getBudgetStatus', () => {
  it('maps usage to PRD thresholds with exact integer boundaries', () => {
    expect(getBudgetStatus(0, 0)).toBe('no_budget');
    expect(getBudgetStatus(0, 1)).toBe('overspent');

    expect(getBudgetStatus(1_000, 0)).toBe('healthy');
    expect(getBudgetStatus(1_000, 699)).toBe('healthy');
    expect(getBudgetStatus(1_000, 700)).toBe('attention');
    expect(getBudgetStatus(1_000, 899)).toBe('attention');
    expect(getBudgetStatus(1_000, 900)).toBe('near_limit');
    expect(getBudgetStatus(1_000, 999)).toBe('near_limit');
    expect(getBudgetStatus(1_000, 1_000)).toBe('exhausted');
    expect(getBudgetStatus(1_000, 1_001)).toBe('overspent');
  });

  it('handles small and odd allocations without floating point drift', () => {
    expect(getBudgetStatus(3, 2)).toBe('healthy');
    expect(getBudgetStatus(3, 3)).toBe('exhausted');
    expect(getBudgetStatus(10, 7)).toBe('attention');
    expect(getBudgetStatus(10, 9)).toBe('near_limit');
    expect(getBudgetStatus(500_001, 450_001)).toBe('near_limit');
    expect(getBudgetStatus(500_001, 350_000)).toBe('healthy');
    expect(getBudgetStatus(500_001, 350_001)).toBe('attention');
  });

  it('keeps threshold boundaries exact near the safe integer limit', () => {
    const allocated = Number.MAX_SAFE_INTEGER;
    const amountAt = (percent: bigint) => Number((BigInt(allocated) * percent + 99n) / 100n);

    const at70 = amountAt(70n);
    const at90 = amountAt(90n);
    expect(getBudgetStatus(allocated, at70 - 1)).toBe('healthy');
    expect(getBudgetStatus(allocated, at70)).toBe('attention');
    expect(getBudgetStatus(allocated, at90 - 1)).toBe('attention');
    expect(getBudgetStatus(allocated, at90)).toBe('near_limit');
  });
  it('rejects negative or fractional rupiah inputs', () => {
    expect(() => getBudgetStatus(-1, 0)).toThrow(TypeError);
    expect(() => getBudgetStatus(100, -1)).toThrow(TypeError);
    expect(() => getBudgetStatus(100.5, 10)).toThrow(TypeError);
    expect(() => calculateRemainingBudget(Number.NaN, 0)).toThrow(TypeError);
    expect(() => calculateBudgetUtilization(100, 1.2)).toThrow(TypeError);
  });
});
