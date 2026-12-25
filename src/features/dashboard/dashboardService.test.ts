import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/database';
import { getDashboardSummary } from '@/features/dashboard/dashboardService';
import { switchFinancialMode } from '@/features/settings/settingsService';
import { toLocalDateKey } from '@/lib/dates';
import { putTransaction } from '@/repositories/transactionRepository';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';
import type { AllocationBucket, Transaction } from '@/types/domain';

const now = () => new Date();
const todayKey = () => toLocalDateKey(now());

async function addExpense(
  amount: number,
  allocation: AllocationBucket,
  occurredAt = now().toISOString(),
) {
  const timestamp = now().toISOString();
  const expense: Transaction = {
    id: crypto.randomUUID(),
    type: 'expense',
    amount,
    title: allocation === 'needs' ? 'Belanja kebutuhan' : 'Jajan',
    allocation,
    categoryId:
      allocation === 'needs'
        ? 'cat:student:needs:makan-sekolah'
        : 'cat:student:wants:jajan-tambahan',
    occurredAt,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await putTransaction(expense);
  return expense;
}

async function seedIncomeUser() {
  return seedOnboarding({
    mode: 'student',
    periodType: 'monthly',
    openingCash: 250_000,
    firstIncome: {
      amount: 1_000_001,
      sourceId: 'src:student:uang-saku-bulanan',
      description: 'Uang saku Desember',
      dateKey: todayKey(),
    },
  });
}

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  await getDb().delete();
});

describe('getDashboardSummary', () => {
  it('derives all totals from persisted records and keeps opening cash separate', async () => {
    await seedIncomeUser();
    const summary = await getDashboardSummary(now());

    expect(summary.mode).toBe('student');
    expect(summary.periodType).toBe('monthly');
    expect(summary.hasIncome).toBe(true);
    expect(summary.incomeTotal).toBe(1_000_001);
    expect(summary.expenseTotal).toBe(0);
    expect(summary.transactionCount).toBe(1);
    expect(summary.needs).toEqual({
      allocated: 500_001,
      spent: 0,
      remaining: 500_001,
      utilization: 0,
      status: 'healthy',
    });
    expect(summary.wants).toEqual({
      allocated: 300_000,
      spent: 0,
      remaining: 300_000,
      utilization: 0,
      status: 'healthy',
    });
    expect(summary.savings).toEqual({
      allocated: 200_000,
      confirmed: 0,
      pending: 200_000,
    });
    expect(summary.remainingBudget).toBe(800_001);
    expect(summary.combinedStatus).toBe('healthy');
    expect(summary.openingCashTotal).toBe(250_000);
    expect(summary.recent).toHaveLength(1);
    expect(summary.recent[0]).toMatchObject({
      type: 'income',
      title: 'Uang saku Desember',
      amount: 1_000_001,
      subtitle: 'Uang saku bulanan',
    });
  });

  it('returns an empty honest summary for a user who skipped the first income', async () => {
    const result = await seedOnboarding({ mode: 'student' });
    expect(result.profile?.mode).toBe('student');
    const summary = await getDashboardSummary(now());
    expect(summary.hasIncome).toBe(false);
    expect(summary.transactionCount).toBe(0);
    expect(summary.incomeTotal).toBe(0);
    expect(summary.remainingBudget).toBe(0);
    expect(summary.needs.allocated).toBe(0);
    expect(summary.needs.status).toBe('no_budget');
    expect(summary.savings).toEqual({ allocated: 0, confirmed: 0, pending: 0 });
    expect(summary.openingCashTotal).toBe(0);
    expect(summary.recent).toEqual([]);
  });

  it('subtracts expenses per bucket and never touches the savings plan', async () => {
    await seedIncomeUser();
    await addExpense(400_000, 'needs');
    await addExpense(300_000, 'wants');

    const summary = await getDashboardSummary(now());
    expect(summary.expenseTotal).toBe(700_000);
    expect(summary.needs.spent).toBe(400_000);
    expect(summary.needs.remaining).toBe(100_001);
    // 400.000 / 500.001 = 79.99% -> attention
    expect(summary.needs.status).toBe('attention');
    expect(summary.wants.spent).toBe(300_000);
    expect(summary.wants.remaining).toBe(0);
    expect(summary.wants.status).toBe('exhausted');
    expect(summary.remainingBudget).toBe(100_001);
    expect(summary.combinedStatus).toBe('attention');
    expect(summary.savings).toEqual({ allocated: 200_000, confirmed: 0, pending: 200_000 });
  });

  it('keeps negative budgets visible and does not silently consume savings', async () => {
    await seedIncomeUser();
    await addExpense(400_000, 'needs');
    await addExpense(300_000, 'wants');
    await addExpense(200_000, 'needs');

    const summary = await getDashboardSummary(now());
    expect(summary.needs.spent).toBe(600_000);
    expect(summary.needs.remaining).toBe(-99_999);
    expect(summary.needs.status).toBe('overspent');
    expect(summary.needs.utilization).toBeGreaterThan(100);
    expect(summary.remainingBudget).toBe(-99_999);
    expect(summary.combinedStatus).toBe('overspent');
    // Savings plan stays untouched as pending, not spent.
    expect(summary.savings).toEqual({ allocated: 200_000, confirmed: 0, pending: 200_000 });
  });

  it('ignores soft-deleted and out-of-period transactions', async () => {
    await seedIncomeUser();
    const previousMonth = new Date(now().getFullYear(), now().getMonth() - 1, 15, 12);
    await addExpense(50_000, 'wants', previousMonth.toISOString());

    const softDeleted = await addExpense(25_000, 'needs');
    await getDb().transactions.update(softDeleted.id, { deletedAt: new Date().toISOString() });

    const summary = await getDashboardSummary(now());
    expect(summary.expenseTotal).toBe(0);
    expect(summary.wants.spent).toBe(0);
    expect(summary.needs.spent).toBe(0);
    expect(summary.transactionCount).toBe(1);
  });

  it('uses the selected rolling period and returns the amount privacy preference', async () => {
    await seedIncomeUser();
    const yesterday = new Date(now());
    yesterday.setDate(yesterday.getDate() - 1);
    await addExpense(20_000, 'needs', yesterday.toISOString());
    await getDb().settings.update('app', { periodType: 'daily', hideAmounts: true });

    const summary = await getDashboardSummary(now());
    expect(summary.periodType).toBe('daily');
    expect(summary.hideAmounts).toBe(true);
    expect(summary.expenseTotal).toBe(0);
    expect(summary.needs.spent).toBe(0);
  });
  it('uses the switched mode in the summary while keeping the original data', async () => {
    await seedIncomeUser();
    await addExpense(100_000, 'needs');

    await switchFinancialMode('income');
    const summary = await getDashboardSummary(now());
    expect(summary.mode).toBe('income');
    expect(summary.incomeTotal).toBe(1_000_001);
    expect(summary.needs.spent).toBe(100_000);
    expect(summary.needs.remaining).toBe(400_001);
    expect(summary.recent[0]?.subtitle).toContain('Kebutuhan');
  });
});
