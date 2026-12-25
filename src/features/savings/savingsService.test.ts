import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/database';
import { getDashboardSummary } from '@/features/dashboard/dashboardService';
import { deleteTransaction } from '@/features/transactions/transactionService';
import {
  createEmergencyWithdrawal,
  createSavingsDeposit,
  createSavingsGoal,
  getSavingsOverview,
  setSavingsGoalArchived,
} from '@/features/savings/savingsService';
import { getByIncomeTransactionId } from '@/repositories/allocationRepository';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';
import { toLocalDateKey } from '@/lib/dates';

const today = () => toLocalDateKey(new Date());
let incomeId = '';
let allocationId = '';

beforeEach(async () => {
  await freshDatabase();
  const result = await seedOnboarding({
    mode: 'student',
    firstIncome: {
      amount: 500_000,
      sourceId: 'src:student:uang-saku-mingguan',
      description: 'Uang saku mingguan',
      dateKey: today(),
    },
  });
  incomeId = result.profile
    ? (await getDb().transactions.where('type').equals('income').first())!.id
    : '';
  allocationId = (await getByIncomeTransactionId(incomeId))!.id;
});

afterEach(async () => {
  await getDb().delete();
});

describe('savings deposits', () => {
  it('confirms partial deposits against exactly one pending income allocation', async () => {
    const result = await createSavingsDeposit({
      amount: 40_000,
      allocationId,
      destinationType: 'unassigned',
      dateKey: today(),
    });
    expect(result.deposit).toMatchObject({
      amount: 40_000,
      allocationId,
      destinationType: 'unassigned',
    });
    expect(result.transaction).toMatchObject({ type: 'savings_deposit', amount: 40_000 });
    await expect(deleteTransaction(result.transaction.id)).rejects.toThrow(
      /Riwayat setoran dan penarikan/,
    );
    expect(await getByIncomeTransactionId(incomeId)).toMatchObject({
      savingsAmount: 100_000,
      pendingSavingsAmount: 60_000,
      confirmedSavingsAmount: 40_000,
    });
    expect((await getSavingsOverview()).confirmedAmount).toBe(40_000);
  });

  it('allows the remaining partial deposit but rejects an amount above pending', async () => {
    await createSavingsDeposit({
      amount: 60_000,
      allocationId,
      destinationType: 'unassigned',
      dateKey: today(),
    });
    await createSavingsDeposit({
      amount: 40_000,
      allocationId,
      destinationType: 'emergency',
      dateKey: today(),
    });
    await expect(
      createSavingsDeposit({
        amount: 1,
        allocationId,
        destinationType: 'unassigned',
        dateKey: today(),
      }),
    ).rejects.toThrow(/Setoran melebihi sisa rencana tabungan/);
    expect(await getByIncomeTransactionId(incomeId)).toMatchObject({
      pendingSavingsAmount: 0,
      confirmedSavingsAmount: 100_000,
    });
    expect(await getDb().deposits.count()).toBe(2);
  });

  it('links a deposit to one goal and marks that goal completed at its target', async () => {
    const goal = await createSavingsGoal({ title: 'Buku baru', targetAmount: 40_000 });
    await createSavingsDeposit({
      amount: 40_000,
      allocationId,
      destinationType: 'goal',
      destinationId: goal.id,
      dateKey: today(),
    });
    expect((await getSavingsOverview()).goals).toEqual([
      expect.objectContaining({ id: goal.id, contributedAmount: 40_000, status: 'completed' }),
    ]);
    await expect(
      createSavingsDeposit({
        amount: 1,
        allocationId,
        destinationType: 'goal',
        destinationId: goal.id,
        dateKey: today(),
      }),
    ).rejects.toThrow('Pilih target tabungan yang masih aktif.');
  });

  it('rejects goal destination mismatches and invalid amounts', async () => {
    await expect(
      createSavingsDeposit({
        amount: 10_000,
        allocationId,
        destinationType: 'goal',
        dateKey: today(),
      }),
    ).rejects.toThrow();
    await expect(
      createSavingsDeposit({
        amount: 0,
        allocationId,
        destinationType: 'emergency',
        dateKey: today(),
      }),
    ).rejects.toThrow();
    expect(await getDb().deposits.count()).toBe(0);
  });
});

describe('savings goals', () => {
  it('validates and archives goals without deleting their history', async () => {
    await expect(createSavingsGoal({ title: '  ', targetAmount: 100_000 })).rejects.toThrow();
    const goal = await createSavingsGoal({ title: 'Dana darurat kecil', targetAmount: 100_000 });
    expect(await setSavingsGoalArchived(goal.id, true)).toMatchObject({ status: 'archived' });
    expect(await setSavingsGoalArchived(goal.id, false)).toMatchObject({ status: 'active' });
  });
});

describe('emergency fund withdrawals', () => {
  it('records a reasoned withdrawal separately from ordinary spending', async () => {
    await createSavingsDeposit({
      amount: 50_000,
      allocationId,
      destinationType: 'emergency',
      dateKey: today(),
    });
    const result = await createEmergencyWithdrawal({
      amount: 20_000,
      reason: 'Obat mendesak',
      dateKey: today(),
    });
    expect(result.transaction).toMatchObject({
      type: 'emergency_withdrawal',
      amount: 20_000,
      note: 'Obat mendesak',
    });
    expect((await getSavingsOverview()).emergencyBalance).toBe(30_000);
    expect((await getDashboardSummary()).expenseTotal).toBe(0);
  });

  it('rejects empty reasons and withdrawals above the available emergency balance', async () => {
    await expect(
      createEmergencyWithdrawal({ amount: 1, reason: '', dateKey: today() }),
    ).rejects.toThrow();
    await createSavingsDeposit({
      amount: 20_000,
      allocationId,
      destinationType: 'emergency',
      dateKey: today(),
    });
    await expect(
      createEmergencyWithdrawal({ amount: 20_001, reason: 'Perlu biaya', dateKey: today() }),
    ).rejects.toThrow(/Penarikan melebihi saldo dana darurat/);
    expect(await getDb().emergencyWithdrawals.count()).toBe(0);
  });
});
