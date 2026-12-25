import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/database';
import { allocateIncome } from '@/engines/allocation/allocateIncome';
import { getDashboardSummary } from '@/features/dashboard/dashboardService';
import { switchFinancialMode } from '@/features/settings/settingsService';
import {
  createExpense,
  createIncome,
  deleteTransaction,
  getTransactionDetail,
  getTransactionFormContext,
  listTransactionHistory,
  restoreTransaction,
  updateExpense,
  updateIncome,
  validateExpenseInput,
  validateIncomeInput,
  type ExpenseInput,
  type IncomeInput,
} from '@/features/transactions/transactionService';
import { getByIncomeTransactionId } from '@/repositories/allocationRepository';
import { toLocalDateKey } from '@/lib/dates';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';

const todayKey = () => toLocalDateKey(new Date());

async function seedStudentWithIncome(amount = 1_000_000) {
  await seedOnboarding({
    mode: 'student',
    periodType: 'monthly',
    firstIncome: {
      amount,
      sourceId: 'src:student:uang-saku-bulanan',
      description: 'Uang saku bulanan',
      dateKey: todayKey(),
    },
  });
  const transactions = await listTransactionHistory();
  return transactions[0]!;
}

function expenseInput(overrides: Record<string, unknown> = {}): ExpenseInput {
  return {
    amount: 25_000,
    description: 'Makan siang sekolah',
    allocation: 'needs',
    categoryId: 'cat:student:needs:makan-sekolah',
    dateKey: todayKey(),
    ...overrides,
  } as ExpenseInput;
}

function incomeInput(overrides: Record<string, unknown> = {}): IncomeInput {
  return {
    amount: 200_000,
    sourceId: 'src:student:uang-saku-mingguan',
    description: 'Uang saku mingguan',
    dateKey: todayKey(),
    ...overrides,
  } as IncomeInput;
}

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  await getDb().delete();
});

describe('transaction validation', () => {
  it('rejects an empty expense with Indonesian field messages', () => {
    const errors = validateExpenseInput(
      expenseInput({
        amount: undefined,
        description: '   ',
        allocation: undefined,
        categoryId: '',
      }),
    );
    expect(errors).toEqual({
      amount: 'Masukkan nominal pengeluaran.',
      description: 'Ceritakan pengeluaran ini untuk apa.',
      allocation: 'Pilih jenis pengeluaran.',
      categoryId: 'Pilih kategori yang sesuai.',
    });
  });

  it('rejects zero/negative/fractional amounts and invalid dates', () => {
    expect(validateExpenseInput(expenseInput({ amount: 0 })).amount).toBe(
      'Nominal harus lebih dari Rp0.',
    );
    expect(validateExpenseInput(expenseInput({ amount: -5_000 })).amount).toBe(
      'Nominal harus lebih dari Rp0.',
    );
    expect(validateExpenseInput(expenseInput({ amount: 10.5 })).amount).toBe(
      'Nominal harus berupa angka bulat rupiah.',
    );
    expect(validateExpenseInput(expenseInput({ dateKey: '2026-02-30' })).dateKey).toBe(
      'Tanggal pengeluaran tidak valid.',
    );
    expect(validateExpenseInput(expenseInput()).amount).toBeUndefined();
  });

  it('rejects an empty income with Indonesian field messages', () => {
    expect(
      validateIncomeInput(
        incomeInput({ amount: undefined, sourceId: '', description: '', dateKey: 'bukan-tanggal' }),
      ),
    ).toEqual({
      amount: 'Masukkan nominal pemasukan.',
      sourceId: 'Pilih sumber pemasukan.',
      description: 'Tulis keterangan pemasukan ini.',
      dateKey: 'Tanggal pemasukan tidak valid.',
    });
  });
});

describe('expense management', () => {
  it('saves an expense offline and refreshes the derived dashboard', async () => {
    await seedStudentWithIncome();

    const created = await createExpense(
      expenseInput({
        amount: 25_000,
        paymentMethod: 'cash',
        note: '  di kantin  ',
      }),
    );

    expect(created).toMatchObject({
      type: 'expense',
      amount: 25_000,
      title: 'Makan siang sekolah',
      allocation: 'needs',
      categoryId: 'cat:student:needs:makan-sekolah',
      paymentMethod: 'cash',
      note: 'di kantin',
    });

    const stored = await getDb().transactions.get(created.id);
    expect(stored).toEqual(created);

    const summary = await getDashboardSummary();
    expect(summary.expenseTotal).toBe(25_000);
    expect(summary.needs.spent).toBe(25_000);
    expect(summary.needs.remaining).toBe(475_000);
    expect(summary.wants.remaining).toBe(300_000);
    expect(summary.savings).toEqual({ allocated: 200_000, confirmed: 0, pending: 200_000 });
  });

  it('refuses a category from the wrong bucket or mode', async () => {
    await seedStudentWithIncome();
    await expect(createExpense(expenseInput({ allocation: 'wants' }))).rejects.toThrow(
      'Pilih kategori yang sesuai dengan jenis pengeluaran dan mode keuangan saat ini.',
    );
    await expect(
      createExpense(expenseInput({ categoryId: 'cat:income:needs:utilitas' })),
    ).rejects.toThrow(
      'Pilih kategori yang sesuai dengan jenis pengeluaran dan mode keuangan saat ini.',
    );
    expect(await getDb().transactions.where('type').equals('expense').count()).toBe(0);
  });

  it('edits an expense, including clearing optional fields, and keeps other records intact', async () => {
    await seedStudentWithIncome();
    const created = await createExpense(
      expenseInput({ paymentMethod: 'debit', note: 'catatan awal' }),
    );
    await createExpense(expenseInput({ description: 'Ongkos', amount: 5_000 }));

    const updated = await updateExpense(
      created.id,
      expenseInput({
        amount: 40_000,
        description: 'Nonton bioskop',
        allocation: 'wants',
        categoryId: 'cat:student:wants:hiburan',
        paymentMethod: undefined,
        note: undefined,
      }),
    );

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated).toMatchObject({
      amount: 40_000,
      title: 'Nonton bioskop',
      allocation: 'wants',
      categoryId: 'cat:student:wants:hiburan',
    });
    expect(updated.paymentMethod).toBeUndefined();
    expect(updated.note).toBeUndefined();
    expect(updated.occurredAt).toBe(created.occurredAt);

    const summary = await getDashboardSummary();
    expect(summary.expenseTotal).toBe(45_000);
    expect(summary.needs.spent).toBe(5_000);
    expect(summary.wants.spent).toBe(40_000);
  });

  it('soft-deletes an expense and restores it through Undo without losing data', async () => {
    await seedStudentWithIncome();
    const created = await createExpense(expenseInput({ amount: 30_000 }));

    const deleted = await deleteTransaction(created.id);
    expect(deleted.deletedAt).toBeTruthy();
    expect((await getDashboardSummary()).expenseTotal).toBe(0);
    expect(await listTransactionHistory()).toHaveLength(1);
    expect(await getTransactionDetail(created.id)).toBeNull();
    await expect(deleteTransaction(created.id)).rejects.toThrow(
      'Transaksi tidak ditemukan atau sudah dihapus.',
    );

    const restored = await restoreTransaction(created.id);
    expect(restored.deletedAt).toBeUndefined();
    expect((await getDashboardSummary()).expenseTotal).toBe(30_000);
    expect(await getTransactionDetail(created.id)).toMatchObject({ amount: 30_000 });
  });
});

describe('income management', () => {
  it('creates income with an exact fixed allocation and records it in history', async () => {
    await seedOnboarding({ mode: 'student', firstIncome: null });

    const created = await createIncome(incomeInput({ amount: 333_333, note: '  minggu ini  ' }));

    const expected = allocateIncome(333_333);
    expect(created.transaction).toMatchObject({
      type: 'income',
      amount: 333_333,
      title: 'Uang saku mingguan',
      incomeSourceId: 'src:student:uang-saku-mingguan',
      note: 'minggu ini',
    });
    expect(created.allocation).toMatchObject({
      incomeTransactionId: created.transaction.id,
      needsAmount: expected.needs,
      wantsAmount: expected.wants,
      savingsAmount: expected.savings,
      pendingSavingsAmount: expected.savings,
      confirmedSavingsAmount: 0,
    });
    expect(expected.needs + expected.wants + expected.savings).toBe(333_333);

    const history = await listTransactionHistory();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      type: 'income',
      title: 'Uang saku mingguan',
      sourceName: 'Uang saku mingguan',
      amount: 333_333,
    });
  });

  it('rejects sources from the other mode', async () => {
    await seedOnboarding({ mode: 'student', firstIncome: null });
    await expect(createIncome(incomeInput({ sourceId: 'src:income:gaji' }))).rejects.toThrow(
      'Sumber pemasukan tidak sesuai dengan mode keuangan saat ini.',
    );
  });

  it('recalculates the fixed allocation when income is edited, in one atomic update', async () => {
    const income = await seedStudentWithIncome(1_000_000);
    const originalAllocation = await getByIncomeTransactionId(income.id);

    const result = await updateIncome(
      income.id,
      incomeInput({ amount: 1_000_001, description: 'Uang saku Desember revisi' }),
    );

    const expected = allocateIncome(1_000_001);
    expect(result.transaction).toMatchObject({
      amount: 1_000_001,
      title: 'Uang saku Desember revisi',
      occurredAt: income.occurredAt,
    });
    expect(result.allocation).toMatchObject({
      id: originalAllocation!.id,
      incomeTransactionId: income.id,
      needsAmount: expected.needs,
      wantsAmount: expected.wants,
      savingsAmount: expected.savings,
      pendingSavingsAmount: expected.savings,
      confirmedSavingsAmount: 0,
    });
    expect(expected.needs + expected.wants + expected.savings).toBe(1_000_001);

    const summary = await getDashboardSummary();
    expect(summary.incomeTotal).toBe(1_000_001);
    expect(summary.needs.allocated).toBe(expected.needs);
    expect(summary.wants.allocated).toBe(expected.wants);
    expect(summary.savings.pending).toBe(expected.savings);
    expect(await getDb().transactions.count()).toBe(1);
    expect(await getDb().allocations.count()).toBe(1);
  });

  it('blocks edits and deletion that would silently discard confirmed savings', async () => {
    const income = await seedStudentWithIncome(500_000);
    await getDb()
      .allocations.where('incomeTransactionId')
      .equals(income.id)
      .modify({ confirmedSavingsAmount: 100_000, pendingSavingsAmount: 0 });

    // New savings for 400.000 would be 80.000, below the confirmed 100.000.
    await expect(updateIncome(income.id, incomeInput({ amount: 400_000 }))).rejects.toThrow(
      /Tabungan yang sudah dikonfirmasi/,
    );
    await expect(deleteTransaction(income.id)).rejects.toThrow(/tabungan terkonfirmasi/);

    // Unchanged data after failed attempts.
    expect((await getDb().transactions.get(income.id))?.amount).toBe(500_000);
    expect((await getByIncomeTransactionId(income.id))?.needsAmount).toBe(250_000);

    // A higher income keeps confirmed savings intact and only grows pending.
    const raised = await updateIncome(income.id, incomeInput({ amount: 600_000 }));
    expect(raised.allocation).toMatchObject({
      needsAmount: 300_000,
      wantsAmount: 180_000,
      savingsAmount: 120_000,
      confirmedSavingsAmount: 100_000,
      pendingSavingsAmount: 20_000,
    });
  });

  it('refuses income correction or deletion when confirmed savings data is inconsistent', async () => {
    const income = await seedStudentWithIncome(500_000);
    await getDb()
      .allocations.where('incomeTransactionId')
      .equals(income.id)
      .modify({ confirmedSavingsAmount: 120_000, pendingSavingsAmount: 0 });

    await expect(updateIncome(income.id, incomeInput({ amount: 600_000 }))).rejects.toThrow(
      /Data tabungan terkonfirmasi tidak konsisten/,
    );
    await expect(deleteTransaction(income.id)).rejects.toThrow(
      /Data tabungan terkonfirmasi tidak konsisten/,
    );
    expect((await getDb().transactions.get(income.id))?.amount).toBe(500_000);
    expect((await getByIncomeTransactionId(income.id))?.confirmedSavingsAmount).toBe(120_000);
  });
  it('soft-deletes an income while retaining its allocation, then restores both exactly', async () => {
    const income = await seedStudentWithIncome(1_000_000);
    const allocationBefore = await getByIncomeTransactionId(income.id);

    await deleteTransaction(income.id);

    expect(await listTransactionHistory()).toHaveLength(0);
    const summaryAfterDelete = await getDashboardSummary();
    expect(summaryAfterDelete.incomeTotal).toBe(0);
    expect(summaryAfterDelete.needs.allocated).toBe(0);
    expect(summaryAfterDelete.transactionCount).toBe(0);
    expect(await getByIncomeTransactionId(income.id)).toEqual(allocationBefore);

    await restoreTransaction(income.id);

    const summaryAfterUndo = await getDashboardSummary();
    expect(summaryAfterUndo.incomeTotal).toBe(1_000_000);
    expect(summaryAfterUndo.needs.allocated).toBe(500_000);
    expect(summaryAfterUndo.wants.allocated).toBe(300_000);
    expect(summaryAfterUndo.savings.pending).toBe(200_000);
    expect(await listTransactionHistory()).toHaveLength(1);
  });

  it('provides detail with allocation breakdown for income', async () => {
    const income = await seedStudentWithIncome(1_000_001);
    const detail = await getTransactionDetail(income.id);
    expect(detail).toMatchObject({
      id: income.id,
      type: 'income',
      title: 'Uang saku bulanan',
      sourceName: 'Uang saku bulanan',
      amount: 1_000_001,
      allocationDetail: {
        needsAmount: 500_001,
        wantsAmount: 300_000,
        savingsAmount: 200_000,
        pendingSavingsAmount: 200_000,
        confirmedSavingsAmount: 0,
      },
    });
  });
});

describe('mode switching and preserved records', () => {
  it('keeps original labels and lets old records be edited after switching modes', async () => {
    const income = await seedStudentWithIncome(1_000_000);
    const expense = await createExpense(expenseInput({ amount: 20_000 }));

    await switchFinancialMode('income');

    const context = await getTransactionFormContext(expense.id);
    expect(context.status).toBe('ready');
    if (context.status !== 'ready') return;
    expect(context.mode).toBe('income');
    expect(context.categories.some((c) => c.id === 'cat:student:needs:makan-sekolah')).toBe(true);
    expect(context.categories.some((c) => c.id === 'cat:income:needs:utilitas')).toBe(true);

    // Keep the original student category after the switch.
    const updatedExpense = await updateExpense(
      expense.id,
      expenseInput({ amount: 22_000, categoryId: 'cat:student:needs:makan-sekolah' }),
    );
    expect(updatedExpense.categoryId).toBe('cat:student:needs:makan-sekolah');
    expect((await getTransactionDetail(expense.id))?.categoryName).toBe('Makan sekolah');

    const incomeContext = await getTransactionFormContext(income.id);
    expect(incomeContext.status).toBe('ready');
    if (incomeContext.status !== 'ready') return;
    expect(incomeContext.sources.some((s) => s.id === 'src:student:uang-saku-bulanan')).toBe(true);
    expect(incomeContext.sources.some((s) => s.id === 'src:income:gaji')).toBe(true);

    // Keeping the original source remains valid after switching modes.
    const updatedIncome = await updateIncome(
      income.id,
      incomeInput({
        amount: 1_200_000,
        sourceId: 'src:student:uang-saku-bulanan',
        description: 'Uang saku bulanan',
      }),
    );
    expect(updatedIncome.transaction.incomeSourceId).toBe('src:student:uang-saku-bulanan');
    expect(updatedIncome.allocation.needsAmount).toBe(600_000);

    // New records must use the current mode's catalog.
    await expect(createExpense(expenseInput())).rejects.toThrow('Pilih kategori yang sesuai');
    await expect(
      createExpense(expenseInput({ categoryId: 'cat:income:needs:utilitas' })),
    ).resolves.toMatchObject({ categoryId: 'cat:income:needs:utilitas' });
    await expect(
      createIncome(incomeInput({ sourceId: 'src:student:uang-saku-mingguan' })),
    ).rejects.toThrow('Sumber pemasukan tidak sesuai');
  });

  it('reports missing or deleted transactions as not found in form context and detail', async () => {
    await seedOnboarding({ mode: 'student', firstIncome: null });
    expect(await getTransactionFormContext('tidak-ada')).toEqual({ status: 'not_found' });
    expect(await getTransactionDetail('tidak-ada')).toBeNull();
    await expect(updateExpense('tidak-ada', expenseInput())).rejects.toThrow(
      'Transaksi tidak ditemukan.',
    );
    await expect(restoreTransaction('tidak-ada')).rejects.toThrow('Transaksi tidak ditemukan.');
  });

  it('history is newest first and resolves labels from stored ids', async () => {
    await seedStudentWithIncome(500_000);
    const olderDate = new Date();
    olderDate.setDate(olderDate.getDate() - 2);
    await createExpense(
      expenseInput({
        amount: 17_000,
        description: 'Ongkos',
        categoryId: 'cat:student:needs:transportasi',
        dateKey: toLocalDateKey(olderDate),
      }),
    );
    await createExpense(
      expenseInput({
        amount: 9_000,
        description: 'Jajan',
        allocation: 'wants',
        categoryId: 'cat:student:wants:jajan-tambahan',
      }),
    );

    const history = await listTransactionHistory();
    const titles = history.map((item) => item.title);
    expect(titles[0]).toBe('Jajan');
    expect(titles[2]).toBe('Ongkos');
    expect(titles).toContain('Uang saku bulanan');
    expect(history[0]).toMatchObject({
      title: 'Jajan',
      categoryName: 'Jajan tambahan',
      allocation: 'wants',
      localDate: todayKey(),
    });
    expect(history[2]?.localDate).toBe(toLocalDateKey(olderDate));
    expect(history.find((item) => item.title === 'Uang saku bulanan')?.sourceName).toBe(
      'Uang saku bulanan',
    );
  });
});
