import { getDb } from '@/db/database';
import type { IncomeAllocation } from '@/types/domain';

export async function getByIncomeTransactionId(
  incomeTransactionId: string,
): Promise<IncomeAllocation | undefined> {
  return getDb().allocations.where('incomeTransactionId').equals(incomeTransactionId).first();
}

export async function listByIncomeTransactionIds(ids: string[]): Promise<IncomeAllocation[]> {
  if (ids.length === 0) return [];
  return getDb().allocations.where('incomeTransactionId').anyOf(ids).toArray();
}

export async function putAllocation(allocation: IncomeAllocation): Promise<void> {
  await getDb().allocations.put(allocation);
}

export async function listAllAllocations(): Promise<IncomeAllocation[]> {
  return getDb().allocations.toArray();
}
