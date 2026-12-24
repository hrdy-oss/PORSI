import { getDb } from '@/db/database';
import type { PeriodBounds } from '@/lib/dates';
import type { BudgetPeriod } from '@/types/domain';

export async function getActivePeriod(): Promise<BudgetPeriod | undefined> {
  const periods = await getDb().budgetPeriods.where('status').equals('active').sortBy('startDate');
  return periods.at(-1);
}

export async function listPeriods(): Promise<BudgetPeriod[]> {
  return getDb().budgetPeriods.orderBy('startDate').reverse().toArray();
}

export async function putPeriod(period: BudgetPeriod): Promise<void> {
  await getDb().budgetPeriods.put(period);
}

export function buildPeriod(bounds: PeriodBounds, now: Date = new Date()): BudgetPeriod {
  const timestamp = now.toISOString();
  return {
    id: crypto.randomUUID(),
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    status: 'active',
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
