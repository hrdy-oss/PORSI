import { ALLOCATION } from '@/types/domain';

export interface IncomeAllocationAmounts {
  needs: number;
  wants: number;
  savings: number;
}

export class InvalidIncomeAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidIncomeAmountError';
  }
}

/** Stable tie-break order for equal fractional remainders (PRD §3.1). */
const REMAINDER_ORDER = ['needs', 'wants', 'savings'] as const;

/**
 * Largest amount whose percentage numerators (amount * 50/30/20) stay exact
 * integers in JavaScript. Real personal-finance inputs are far below this limit.
 */
export const MAX_INCOME_AMOUNT = Math.floor(Number.MAX_SAFE_INTEGER / 50);

/**
 * Splits an integer rupiah amount into the fixed 50/30/20 allocation.
 *
 * Deterministic rounding:
 * 1. Exact fractional amounts use integer numerators (amount * percentage).
 * 2. Every bucket takes the floor of its share.
 * 3. Remaining rupiah go to the largest fractional remainders, one each.
 * 4. Equal remainders follow REMAINDER_ORDER (needs → wants → savings).
 * 5. The result is asserted to sum exactly to the income.
 */
export function allocateIncome(amount: number): IncomeAllocationAmounts {
  if (!Number.isSafeInteger(amount)) {
    throw new InvalidIncomeAmountError('Nominal pemasukan harus berupa angka bulat rupiah.');
  }
  if (amount < 0) {
    throw new InvalidIncomeAmountError('Nominal pemasukan tidak boleh negatif.');
  }
  if (amount > MAX_INCOME_AMOUNT) {
    throw new InvalidIncomeAmountError(
      'Nominal pemasukan terlalu besar untuk dihitung dengan aman.',
    );
  }

  const buckets = REMAINDER_ORDER.map((key, order) => {
    const numerator = amount * ALLOCATION[key];
    return {
      key,
      order,
      floor: Math.floor(numerator / 100),
      remainder: numerator % 100,
    };
  });

  const allocated = buckets.reduce((sum, bucket) => sum + bucket.floor, 0);
  const leftover = amount - allocated;
  if (leftover < 0 || leftover > buckets.length) {
    throw new Error('Hasil pembagian tidak konsisten.');
  }

  const ranked = [...buckets].sort((a, b) => b.remainder - a.remainder || a.order - b.order);
  const bonusKeys = new Set(ranked.slice(0, leftover).map((bucket) => bucket.key));

  const result: IncomeAllocationAmounts = {
    needs: buckets[0]!.floor + (bonusKeys.has('needs') ? 1 : 0),
    wants: buckets[1]!.floor + (bonusKeys.has('wants') ? 1 : 0),
    savings: buckets[2]!.floor + (bonusKeys.has('savings') ? 1 : 0),
  };

  const total = result.needs + result.wants + result.savings;
  if (total !== amount) {
    throw new Error(`Alokasi tidak seimbang: ${total} ≠ ${amount}.`);
  }

  return result;
}
