import {
  calculateBudgetUtilization,
  calculateRemainingBudget,
  getBudgetStatus,
  type BudgetStatus,
} from '@/engines/budget/budget';
import { formatPeriodLabel, getPeriodBounds, periodBoundsToInstants } from '@/lib/dates';
import { listAllCategories, listAllIncomeSources } from '@/repositories/catalogRepository';
import { listByIncomeTransactionIds } from '@/repositories/allocationRepository';
import { getActivePeriod } from '@/repositories/periodRepository';
import { getProfile } from '@/repositories/profileRepository';
import { getSettings } from '@/repositories/settingsRepository';
import { listOpeningCash } from '@/repositories/openingCashRepository';
import { listActiveInRange } from '@/repositories/transactionRepository';
import type {
  AllocationBucket,
  BudgetPeriod,
  FinancialMode,
  PeriodType,
  Transaction,
} from '@/types/domain';

export interface BucketSummary {
  allocated: number;
  spent: number;
  remaining: number;
  utilization: number | null;
  status: BudgetStatus;
}

export interface RecentTransactionView {
  id: string;
  type: Transaction['type'];
  title: string;
  amount: number;
  occurredAt: string;
  subtitle: string;
}

export interface DashboardSummary {
  mode: FinancialMode;
  periodType: PeriodType;
  hideAmounts: boolean;
  period?: BudgetPeriod;
  periodLabel: string;
  hasIncome: boolean;
  incomeTotal: number;
  expenseTotal: number;
  openingCashTotal: number;
  transactionCount: number;
  needs: BucketSummary;
  wants: BucketSummary;
  savings: {
    allocated: number;
    confirmed: number;
    pending: number;
  };
  remainingBudget: number;
  combinedStatus: BudgetStatus;
  recent: RecentTransactionView[];
}

function summarizeBucket(allocated: number, spent: number): BucketSummary {
  return {
    allocated,
    spent,
    remaining: calculateRemainingBudget(allocated, spent),
    utilization: calculateBudgetUtilization(allocated, spent),
    status: getBudgetStatus(allocated, spent),
  };
}

/**
 * Derives every dashboard number from persisted records. Nothing here is stored
 * as a duplicated total or hardcoded. The remaining budget is a budgeting metric,
 * not verified cash.
 */
export async function getDashboardSummary(now: Date = new Date()): Promise<DashboardSummary> {
  const [profile, settings, activePeriod] = await Promise.all([
    getProfile(),
    getSettings(),
    getActivePeriod(),
  ]);
  if (!profile) throw new Error('Profil belum tersedia.');

  const periodType: PeriodType = settings?.periodType ?? 'monthly';
  const bounds =
    periodType === 'custom' && activePeriod
      ? { startDate: activePeriod.startDate, endDate: activePeriod.endDate }
      : getPeriodBounds(periodType, now);
  const { start, end } = periodBoundsToInstants(bounds);

  const transactions = await listActiveInRange(start.toISOString(), end.toISOString());
  const incomeTransactions = transactions.filter((transaction) => transaction.type === 'income');
  const allocations = await listByIncomeTransactionIds(
    incomeTransactions.map((transaction) => transaction.id),
  );

  let needsAllocated = 0;
  let wantsAllocated = 0;
  let savingsAllocated = 0;
  let confirmedSavings = 0;

  for (const allocation of allocations) {
    needsAllocated += allocation.needsAmount;
    wantsAllocated += allocation.wantsAmount;
    savingsAllocated += allocation.savingsAmount;
    confirmedSavings += Math.min(allocation.confirmedSavingsAmount, allocation.savingsAmount);
  }

  let needsSpent = 0;
  let wantsSpent = 0;
  let expenseTotal = 0;

  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue;
    expenseTotal += transaction.amount;
    if (transaction.allocation === 'needs') needsSpent += transaction.amount;
    if (transaction.allocation === 'wants') wantsSpent += transaction.amount;
  }

  const incomeTotal = incomeTransactions.reduce((sum, item) => sum + item.amount, 0);
  const remainingBudget = calculateRemainingBudget(
    needsAllocated + wantsAllocated,
    needsSpent + wantsSpent,
  );

  const [categories, sources, openingCashRecords] = await Promise.all([
    listAllCategories(),
    listAllIncomeSources(),
    listOpeningCash(),
  ]);
  const openingCashTotal = openingCashRecords.reduce((sum, record) => sum + record.amount, 0);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));

  const recent: RecentTransactionView[] = transactions.slice(0, 5).map((transaction) => {
    let subtitle = '';
    if (transaction.type === 'income') {
      subtitle = transaction.incomeSourceId
        ? (sourceNames.get(transaction.incomeSourceId) ?? 'Pemasukan')
        : 'Pemasukan';
    } else if (transaction.type === 'expense') {
      const bucket: AllocationBucket | undefined = transaction.allocation;
      const categoryName = transaction.categoryId
        ? categoryNames.get(transaction.categoryId)
        : undefined;
      subtitle = [
        bucket === 'needs' ? 'Kebutuhan' : bucket === 'wants' ? 'Keinginan' : null,
        categoryName,
      ]
        .filter(Boolean)
        .join(' · ');
    } else if (transaction.type === 'savings_deposit') {
      subtitle = 'Setoran tabungan';
    } else if (transaction.type === 'emergency_withdrawal') {
      subtitle = 'Penarikan dana darurat';
    }
    return {
      id: transaction.id,
      type: transaction.type,
      title: transaction.title,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt,
      subtitle,
    };
  });

  return {
    mode: profile.mode,
    periodType,
    hideAmounts: settings?.hideAmounts ?? false,
    period: activePeriod,
    periodLabel: formatPeriodLabel(periodType, bounds),
    hasIncome: incomeTransactions.length > 0,
    incomeTotal,
    expenseTotal,
    openingCashTotal,
    transactionCount: transactions.length,
    needs: summarizeBucket(needsAllocated, needsSpent),
    wants: summarizeBucket(wantsAllocated, wantsSpent),
    savings: {
      allocated: savingsAllocated,
      confirmed: confirmedSavings,
      pending: Math.max(0, savingsAllocated - confirmedSavings),
    },
    remainingBudget,
    combinedStatus: getBudgetStatus(needsAllocated + wantsAllocated, needsSpent + wantsSpent),
    recent,
  };
}
