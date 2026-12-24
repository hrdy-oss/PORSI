export const BUDGET_THRESHOLDS = {
  attention: 70,
  nearLimit: 90,
} as const;

export type BudgetStatus =
  'no_budget' | 'healthy' | 'attention' | 'near_limit' | 'exhausted' | 'overspent';

function assertWholeRupiah(value: number, name: string, { allowNegative = false } = {}) {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`${name} harus berupa angka bulat rupiah.`);
  }
  if (!allowNegative && value < 0) {
    throw new TypeError(`${name} tidak boleh negatif.`);
  }
}

/**
 * Percentage of an allocation already spent, or null when there is no budget
 * (avoids division by zero). Values above 100 mean overspending.
 */
export function calculateBudgetUtilization(allocated: number, spent: number): number | null {
  assertWholeRupiah(allocated, 'Anggaran');
  assertWholeRupiah(spent, 'Pengeluaran');
  if (allocated === 0) return null;
  return (spent / allocated) * 100;
}

/** Allocated minus spent. Negative values are returned as-is and never hidden. */
export function calculateRemainingBudget(allocated: number, spent: number): number {
  assertWholeRupiah(allocated, 'Anggaran');
  assertWholeRupiah(spent, 'Pengeluaran');
  return allocated - spent;
}

/**
 * Status thresholds (PRD §7.7), compared with integer arithmetic:
 * under 70% healthy, 70–89% attention, 90–99% near_limit, 100% exhausted, over 100% overspent.
 * A zero budget with spending is overspent; a zero budget without spending is no_budget.
 */
export function getBudgetStatus(allocated: number, spent: number): BudgetStatus {
  assertWholeRupiah(allocated, 'Anggaran');
  assertWholeRupiah(spent, 'Pengeluaran');

  if (allocated === 0) return spent > 0 ? 'overspent' : 'no_budget';
  if (spent > allocated) return 'overspent';
  if (spent === allocated) return 'exhausted';
  if (spent * 100 >= allocated * BUDGET_THRESHOLDS.nearLimit) return 'near_limit';
  if (spent * 100 >= allocated * BUDGET_THRESHOLDS.attention) return 'attention';
  return 'healthy';
}
