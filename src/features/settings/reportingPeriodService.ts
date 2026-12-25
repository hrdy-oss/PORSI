import { getDb } from '@/db/database';
import { notifyDataChanged } from '@/lib/dataVersion';
import { getPeriodBounds, type CustomPeriodInput } from '@/lib/dates';
import { buildPeriod, getActivePeriod } from '@/repositories/periodRepository';
import type { AppSettings, PeriodType } from '@/types/domain';

export async function getCurrentCustomPeriod(): Promise<CustomPeriodInput | undefined> {
  const period = await getActivePeriod();
  return period ? { startDate: period.startDate, endDate: period.endDate } : undefined;
}
/** Saves the reporting window and creates a new active period only for custom ranges. */
export async function updateReportingPeriod(
  periodType: PeriodType,
  custom?: CustomPeriodInput,
): Promise<AppSettings> {
  const now = new Date();
  const bounds = getPeriodBounds(periodType, now, custom);
  const db = getDb();
  const updated = await db.transaction('rw', [db.settings, db.budgetPeriods], async () => {
    const current = await db.settings.get('app');
    if (!current) throw new Error('Pengaturan aplikasi belum tersedia.');

    const next: AppSettings = {
      ...current,
      periodType,
      updatedAt: now.toISOString(),
    };
    await db.settings.put(next);

    if (periodType === 'custom') {
      const active = await db.budgetPeriods.where('status').equals('active').toArray();
      for (const period of active) {
        await db.budgetPeriods.put({ ...period, status: 'closed', updatedAt: now.toISOString() });
      }
      await db.budgetPeriods.put(buildPeriod(bounds, now));
    }
    return next;
  });

  notifyDataChanged();
  return updated;
}
