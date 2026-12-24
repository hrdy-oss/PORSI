import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb, reopenAppDatabaseForTests } from '@/db/database';
import {
  ensureCatalogSeeded,
  listAllCategories,
  listAllIncomeSources,
  listCategoriesByMode,
  listIncomeSourcesByMode,
} from '@/repositories/catalogRepository';
import { putAllocation, listAllAllocations } from '@/repositories/allocationRepository';
import { getProfile, updateProfileMode } from '@/repositories/profileRepository';
import {
  listAllActive,
  putTransaction,
  softDeleteTransaction,
} from '@/repositories/transactionRepository';
import { switchFinancialMode } from '@/features/settings/settingsService';
import { toLocalDateKey } from '@/lib/dates';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';
import type { IncomeAllocation, Transaction } from '@/types/domain';

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  const db = getDb();
  await db.delete();
});

describe('local database and catalog seeds', () => {
  it('creates the v1 schema meta record on first open', async () => {
    const db = getDb();
    await db.open();
    expect(await db.meta.get('schemaVersion')).toEqual({ key: 'schemaVersion', value: '1' });
    expect(db.tables.map((table) => table.name).sort()).toEqual(
      [
        'allocations',
        'budgetPeriods',
        'categories',
        'checkIns',
        'deposits',
        'emergencyWithdrawals',
        'goals',
        'incomeSources',
        'meta',
        'openingCash',
        'profile',
        'reminders',
        'settings',
        'transactions',
      ].sort(),
    );
  });

  it('seeds both modes idempotently with PRD default categories and sources', async () => {
    await ensureCatalogSeeded();
    const firstCategories = await listAllCategories();
    const firstSources = await listAllIncomeSources();
    expect(firstCategories).toHaveLength(34);
    expect(firstSources).toHaveLength(16);

    const studentNeeds = (await listCategoriesByMode('student')).filter(
      (category) => category.allocation === 'needs',
    );
    const studentWants = (await listCategoriesByMode('student')).filter(
      (category) => category.allocation === 'wants',
    );
    const incomeNeeds = (await listCategoriesByMode('income')).filter(
      (category) => category.allocation === 'needs',
    );
    const incomeWants = (await listCategoriesByMode('income')).filter(
      (category) => category.allocation === 'wants',
    );
    expect(studentNeeds).toHaveLength(8);
    expect(studentWants).toHaveLength(8);
    expect(incomeNeeds).toHaveLength(10);
    expect(incomeWants).toHaveLength(8);
    expect(studentNeeds.map((item) => item.name)).toContain('Makan sekolah');
    expect(incomeNeeds.map((item) => item.name)).toContain('Belanja bahan makanan');
    expect(incomeWants.map((item) => item.name)).toContain('Makan di luar');
    expect((await listIncomeSourcesByMode('student')).map((item) => item.name)).toContain(
      'Uang saku bulanan',
    );
    expect((await listIncomeSourcesByMode('income')).map((item) => item.name)).toContain('Gaji');

    // Seeding again must not duplicate or overwrite rows.
    const before = await getDb().categories.get(studentNeeds[0]!.id);
    await ensureCatalogSeeded();
    expect(await listAllCategories()).toHaveLength(firstCategories.length);
    expect(await listAllIncomeSources()).toHaveLength(firstSources.length);
    expect(await getDb().categories.get(studentNeeds[0]!.id)).toEqual(before);
  });

  it('keeps data after closing and reopening the database', async () => {
    await freshDatabase('porsi-reopen-test');
    await seedOnboarding({
      mode: 'income',
      openingCash: 150_000,
      firstIncome: {
        amount: 1_000_001,
        sourceId: 'src:income:gaji',
        description: 'Gaji bulan ini',
        dateKey: toLocalDateKey(new Date()),
      },
    });

    const beforeProfile = await getProfile();
    const name = getDb().name;
    getDb().close();
    await reopenAppDatabaseForTests(name);

    const afterProfile = await getProfile();
    expect(afterProfile).toEqual(beforeProfile);
    expect(afterProfile?.mode).toBe('income');
    expect(afterProfile?.onboardingCompleted).toBe(true);
    expect(await getDb().transactions.count()).toBe(1);
    expect(await getDb().allocations.count()).toBe(1);
    expect(await getDb().budgetPeriods.count()).toBe(1);
    expect(await getDb().openingCash.count()).toBe(1);
    expect(await getDb().reminders.count()).toBe(1);
  });
});

describe('repository constraints', () => {
  it('prevents two allocations for the same income transaction', async () => {
    const now = new Date().toISOString();
    const income: Transaction = {
      id: 'inc-1',
      type: 'income',
      amount: 100_000,
      title: 'Pemasukan uji',
      incomeSourceId: 'src:student:uang-saku-bulanan',
      occurredAt: now,
      createdAt: now,
      updatedAt: now,
    };
    await putTransaction(income);

    const base: IncomeAllocation = {
      id: 'alloc-1',
      incomeTransactionId: income.id,
      needsAmount: 50_000,
      wantsAmount: 30_000,
      savingsAmount: 20_000,
      pendingSavingsAmount: 20_000,
      confirmedSavingsAmount: 0,
      createdAt: now,
      updatedAt: now,
    };
    await putAllocation(base);
    await expect(putAllocation({ ...base, id: 'alloc-2' })).rejects.toThrow();
    expect(await listAllAllocations()).toHaveLength(1);
  });

  it('soft deletes transactions while keeping the record for history', async () => {
    const now = new Date().toISOString();
    const expense: Transaction = {
      id: 'exp-1',
      type: 'expense',
      amount: 15_000,
      title: 'Makan siang',
      allocation: 'needs',
      categoryId: 'cat:student:needs:makan-sekolah',
      occurredAt: now,
      createdAt: now,
      updatedAt: now,
    };
    await putTransaction(expense);
    expect(await listAllActive()).toHaveLength(1);

    const deleted = await softDeleteTransaction('exp-1');
    expect(deleted?.deletedAt).toBeTruthy();
    expect(await listAllActive()).toHaveLength(0);
    expect(await getDb().transactions.get('exp-1')).toBeDefined();
  });

  it('requires an existing profile before switching mode', async () => {
    await expect(updateProfileMode('income')).rejects.toThrow();
  });
});

describe('mode switching', () => {
  it('preserves transactions, allocations, and original category labels', async () => {
    await seedOnboarding({
      mode: 'income',
      firstIncome: {
        amount: 1_000_001,
        sourceId: 'src:income:gaji',
        description: 'Gaji pertama',
        dateKey: toLocalDateKey(new Date()),
      },
    });
    const transactionsBefore = await getDb().transactions.toArray();
    const allocationsBefore = await getDb().allocations.toArray();
    const categoriesBefore = await listAllCategories();
    const goalsBefore = await getDb().goals.toArray();

    const updated = await switchFinancialMode('student');
    expect(updated.mode).toBe('student');
    expect((await getProfile())?.mode).toBe('student');

    expect(await getDb().transactions.toArray()).toEqual(transactionsBefore);
    expect(await getDb().allocations.toArray()).toEqual(allocationsBefore);
    expect(await listAllCategories()).toEqual(categoriesBefore);
    expect(await getDb().goals.toArray()).toEqual(goalsBefore);

    // Both modes' catalogs remain available; the old label is untouched.
    const incomeCategories = await listCategoriesByMode('income');
    expect(incomeCategories.map((item) => item.name)).toContain('Belanja bahan makanan');
    expect(incomeCategories).toHaveLength(18);
    expect(await listIncomeSourcesByMode('student')).toHaveLength(8);
    expect(await listIncomeSourcesByMode('income')).toHaveLength(8);
  });
});
