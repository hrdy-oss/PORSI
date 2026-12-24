import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/database';
import { completeOnboarding, getDeviceTimezone } from '@/features/onboarding/onboardingService';
import { allocateIncome } from '@/engines/allocation/allocateIncome';
import { addDays, dateKeyToOccurredAt, toLocalDateKey } from '@/lib/dates';
import { getCategoryById, ensureCatalogSeeded } from '@/repositories/catalogRepository';
import { getByIncomeTransactionId, listAllAllocations } from '@/repositories/allocationRepository';
import { listOpeningCash } from '@/repositories/openingCashRepository';
import { getProfile } from '@/repositories/profileRepository';
import { getReminders } from '@/repositories/reminderRepository';
import { getSettings } from '@/repositories/settingsRepository';
import { listActiveInRange } from '@/repositories/transactionRepository';
import { freshDatabase } from '@/test/fixtures';
import { periodBoundsToInstants } from '@/lib/dates';

const todayKey = () => toLocalDateKey(new Date());
const futureKey = (days: number) => toLocalDateKey(addDays(new Date(), days));

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  await getDb().delete();
});

describe('completeOnboarding', () => {
  it('completes the student path without login and stores only what was filled', async () => {
    const result = await completeOnboarding({
      mode: 'student',
      periodType: 'weekly',
      openingCash: null,
      firstIncome: null,
      savingsGoal: null,
      reminder: { enabled: false, localTime: '20:00' },
    });

    expect(result.profile).toMatchObject({
      mode: 'student',
      onboardingCompleted: true,
      locale: 'id-ID',
      currency: 'IDR',
    });
    expect(await getProfile()).toEqual(result.profile);
    expect(await getSettings()).toMatchObject({ periodType: 'weekly', hideAmounts: false });
    expect(await listOpeningCash()).toHaveLength(0);
    expect(await getDb().transactions.count()).toBe(0);
    expect(await getDb().allocations.count()).toBe(0);
    expect(await getDb().goals.count()).toBe(0);
    expect(await getReminders()).toMatchObject({
      enabled: false,
      localTime: '20:00',
      dailyCheckInEnabled: false,
    });

    const periods = await getDb().budgetPeriods.toArray();
    expect(periods).toHaveLength(1);
    expect(periods[0]).toMatchObject({ status: 'active' });
    expect(periods[0]!.startDate <= todayKey()).toBe(true);
    expect(periods[0]!.endDate >= todayKey()).toBe(true);
  });

  it('completes the income path with every optional field and fixed allocation', async () => {
    const amount = 1_000_001;
    const deadline = futureKey(60);
    const result = await completeOnboarding({
      mode: 'income',
      periodType: 'custom',
      customPeriod: { startDate: todayKey(), endDate: futureKey(30) },
      openingCash: 250_000,
      firstIncome: {
        amount,
        sourceId: 'src:income:gaji',
        description: 'Gaji Desember',
        dateKey: todayKey(),
      },
      savingsGoal: {
        title: 'Dana darurat',
        targetAmount: 5_000_000,
        deadline,
      },
      reminder: { enabled: true, localTime: '19:30' },
    });

    expect(result.profile?.mode).toBe('income');
    expect(await getSettings()).toMatchObject({ periodType: 'custom' });
    expect(await getDb().budgetPeriods.toArray()).toEqual([
      expect.objectContaining({ startDate: todayKey(), endDate: futureKey(30), status: 'active' }),
    ]);

    const opening = await listOpeningCash();
    expect(opening).toHaveLength(1);
    expect(opening[0]!.amount).toBe(250_000);

    const transactions = await getDb().transactions.toArray();
    expect(transactions).toHaveLength(1);
    const income = transactions[0]!;
    expect(income).toMatchObject({
      type: 'income',
      amount,
      title: 'Gaji Desember',
      incomeSourceId: 'src:income:gaji',
    });
    expect(toLocalDateKey(new Date(income.occurredAt))).toBe(todayKey());

    const allocation = await getByIncomeTransactionId(income.id);
    expect(allocation).toMatchObject({
      incomeTransactionId: income.id,
      needsAmount: 500_001,
      wantsAmount: 300_000,
      savingsAmount: 200_000,
      pendingSavingsAmount: 200_000,
      confirmedSavingsAmount: 0,
    });
    expect(allocation!.needsAmount + allocation!.wantsAmount + allocation!.savingsAmount).toBe(
      amount,
    );

    const goals = await getDb().goals.toArray();
    expect(goals).toEqual([
      expect.objectContaining({
        title: 'Dana darurat',
        targetAmount: 5_000_000,
        deadline,
        status: 'active',
      }),
    ]);

    expect(await getReminders()).toMatchObject({
      id: 'default',
      enabled: true,
      localTime: '19:30',
      timezone: getDeviceTimezone(),
      dailyCheckInEnabled: true,
      budgetAlertsEnabled: true,
      savingsRemindersEnabled: true,
    });

    // Opening cash never enters the 50/30/20 allocation.
    expect(allocation!.needsAmount + allocation!.wantsAmount).toBe(
      amount - allocateIncome(amount).savings,
    );
  });

  it('stores the first income inside the period even when the date input is yesterday', async () => {
    const yesterday = futureKey(-1);
    await completeOnboarding({
      mode: 'student',
      periodType: 'monthly',
      openingCash: 0,
      firstIncome: {
        amount: 100_000,
        sourceId: 'src:student:uang-saku-bulanan',
        description: 'Uang saku kemarin',
        dateKey: yesterday,
      },
      savingsGoal: null,
      reminder: { enabled: false, localTime: '20:00' },
    });

    expect(await listOpeningCash()).toHaveLength(0);
    const transactions = await getDb().transactions.toArray();
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.occurredAt).toBe(dateKeyToOccurredAt(yesterday));

    const period = (await getDb().budgetPeriods.toArray())[0]!;
    const { start, end } = periodBoundsToInstants({
      startDate: period.startDate,
      endDate: period.endDate,
    });
    const inPeriod = await listActiveInRange(start.toISOString(), end.toISOString());
    expect(inPeriod).toHaveLength(1);
  });

  it('rejects a source from the other mode and writes nothing', async () => {
    await expect(
      completeOnboarding({
        mode: 'student',
        periodType: 'monthly',
        openingCash: null,
        firstIncome: {
          amount: 100_000,
          sourceId: 'src:income:gaji',
          description: 'Salah mode',
          dateKey: todayKey(),
        },
        savingsGoal: null,
        reminder: { enabled: false, localTime: '20:00' },
      }),
    ).rejects.toThrow('Sumber pemasukan tidak sesuai dengan mode yang dipilih.');

    expect(await getProfile()).toBeUndefined();
    expect(await getDb().transactions.count()).toBe(0);
    expect(await listAllAllocations()).toHaveLength(0);
  });

  it('rejects invalid input: bad custom period, empty income fields, past goal deadline', async () => {
    await expect(
      completeOnboarding({
        mode: 'student',
        periodType: 'custom',
        customPeriod: { startDate: todayKey(), endDate: futureKey(-2) },
        openingCash: null,
        firstIncome: null,
        savingsGoal: null,
        reminder: { enabled: false, localTime: '20:00' },
      }),
    ).rejects.toThrow();

    await expect(
      completeOnboarding({
        mode: 'student',
        periodType: 'monthly',
        openingCash: null,
        firstIncome: {
          amount: 0,
          sourceId: '',
          description: '   ',
          dateKey: todayKey(),
        },
        savingsGoal: null,
        reminder: { enabled: false, localTime: '20:00' },
      }),
    ).rejects.toThrow();

    await expect(
      completeOnboarding({
        mode: 'student',
        periodType: 'monthly',
        openingCash: null,
        firstIncome: null,
        savingsGoal: { title: 'Liburan', targetAmount: 500_000, deadline: futureKey(-5) },
        reminder: { enabled: false, localTime: '20:00' },
      }),
    ).rejects.toThrow();

    expect(await getProfile()).toBeUndefined();
    await ensureCatalogSeeded();
    const legacy = await getCategoryById('cat:student:needs:makan-sekolah');
    expect(legacy?.name).toBe('Makan sekolah');
  });
});
