import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/database';
import { updateReportingPeriod } from '@/features/settings/reportingPeriodService';
import { getActivePeriod } from '@/repositories/periodRepository';
import { getSettings } from '@/repositories/settingsRepository';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';
import { addDays, toLocalDateKey } from '@/lib/dates';

beforeEach(async () => {
  await freshDatabase();
  await seedOnboarding({ mode: 'student', periodType: 'monthly' });
});

afterEach(async () => {
  await getDb().delete();
});

describe('updateReportingPeriod', () => {
  it('persists a rolling period type without pinning its old date bounds', async () => {
    await updateReportingPeriod('weekly');
    expect(await getSettings()).toMatchObject({ periodType: 'weekly' });
  });

  it('replaces the active period when a custom range is saved', async () => {
    const startDate = toLocalDateKey(addDays(new Date(), -5));
    const endDate = toLocalDateKey(new Date());
    await updateReportingPeriod('custom', { startDate, endDate });
    expect(await getSettings()).toMatchObject({ periodType: 'custom' });
    expect(await getActivePeriod()).toMatchObject({ startDate, endDate, status: 'active' });
    expect(await getDb().budgetPeriods.where('status').equals('active').count()).toBe(1);
  });

  it('rejects invalid custom ranges without changing settings', async () => {
    await expect(
      updateReportingPeriod('custom', { startDate: '2026-12-25', endDate: '2026-12-24' }),
    ).rejects.toThrow('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    expect(await getSettings()).toMatchObject({ periodType: 'monthly' });
  });
});
