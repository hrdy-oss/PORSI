import { describe, expect, it } from 'vitest';
import {
  allocateIncome,
  InvalidIncomeAmountError,
  MAX_INCOME_AMOUNT,
} from '@/engines/allocation/allocateIncome';

describe('allocateIncome', () => {
  it('splits clean amounts into fixed 50/30/20 proportions', () => {
    expect(allocateIncome(0)).toEqual({ needs: 0, wants: 0, savings: 0 });
    expect(allocateIncome(1_000)).toEqual({ needs: 500, wants: 300, savings: 200 });
    expect(allocateIncome(10_000)).toEqual({ needs: 5_000, wants: 3_000, savings: 2_000 });
  });

  it('gives leftover rupiah to the largest fractional remainders', () => {
    // 500.000,5 / 300.000,3 / 200.000,2 -> the half rupiah goes to needs.
    expect(allocateIncome(1_000_001)).toEqual({
      needs: 500_001,
      wants: 300_000,
      savings: 200_000,
    });
    // 500,5 / 300,3 / 200,2 -> needs gets the extra rupiah.
    expect(allocateIncome(1_001)).toEqual({ needs: 501, wants: 300, savings: 200 });
  });

  it('breaks exact remainder ties in needs → wants → savings order', () => {
    // 2,5 / 1,5 / 1 -> floors 2/1/1 with one leftover; needs wins the tie.
    expect(allocateIncome(5)).toEqual({ needs: 3, wants: 1, savings: 1 });
    // 1,5 / 0,9 / 0,6 -> floors 1/0/0 with two leftovers; wants then savings.
    expect(allocateIncome(3)).toEqual({ needs: 1, wants: 1, savings: 1 });
    // 1 / 0,6 / 0,4 -> floors 1/0/0 with one leftover; wants is largest.
    expect(allocateIncome(2)).toEqual({ needs: 1, wants: 1, savings: 0 });
    expect(allocateIncome(1)).toEqual({ needs: 1, wants: 0, savings: 0 });
  });

  it('always sums exactly to the income and stays within one rupiah of the exact share', () => {
    const samples = [0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 99, 100, 101, 999, 1_001, 1_003, 12_345];
    for (let amount = 1; amount <= 600; amount += 1) samples.push(amount);
    for (let i = 0; i < 400; i += 1) {
      samples.push(Math.floor(Math.random() * 100_000_000));
    }
    samples.push(MAX_INCOME_AMOUNT, MAX_INCOME_AMOUNT - 1, 900_719_925_474_099);

    for (const amount of samples) {
      if (amount > MAX_INCOME_AMOUNT) continue;
      const result = allocateIncome(amount);
      for (const value of Object.values(result)) {
        expect(Number.isSafeInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
      expect(result.needs + result.wants + result.savings).toBe(amount);

      const exact = {
        needs: (amount * 50) / 100,
        wants: (amount * 30) / 100,
        savings: (amount * 20) / 100,
      };
      expect(Math.abs(result.needs - exact.needs)).toBeLessThan(1);
      expect(Math.abs(result.wants - exact.wants)).toBeLessThan(1);
      expect(Math.abs(result.savings - exact.savings)).toBeLessThan(1);
    }
  });

  it('rejects invalid, negative, fractional, and oversized amounts', () => {
    for (const invalid of [-1, 1.5, 0.1, Number.NaN, Infinity, -Infinity]) {
      expect(() => allocateIncome(invalid)).toThrow(InvalidIncomeAmountError);
    }
    expect(() => allocateIncome(Number.MAX_SAFE_INTEGER)).toThrow(InvalidIncomeAmountError);
    expect(() => allocateIncome(MAX_INCOME_AMOUNT + 1)).toThrow(InvalidIncomeAmountError);
  });
});
