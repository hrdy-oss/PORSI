import { getDb } from '@/db/database';
import type { Transaction } from '@/types/domain';

export async function getTransactionById(id: string): Promise<Transaction | undefined> {
  return getDb().transactions.get(id);
}

export async function putTransaction(transaction: Transaction): Promise<void> {
  await getDb().transactions.put(transaction);
}

/** Active (non-deleted) transactions within an inclusive ISO instant range, newest first. */
export async function listActiveInRange(startIso: string, endIso: string): Promise<Transaction[]> {
  const rows = await getDb()
    .transactions.where('occurredAt')
    .between(startIso, endIso, true, true)
    .toArray();
  return rows
    .filter((transaction) => !transaction.deletedAt)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export async function listRecentActive(limit = 20): Promise<Transaction[]> {
  const rows = await getDb().transactions.orderBy('occurredAt').reverse().toArray();
  return rows.filter((transaction) => !transaction.deletedAt).slice(0, limit);
}

export async function listAllActive(): Promise<Transaction[]> {
  const rows = await getDb().transactions.orderBy('occurredAt').reverse().toArray();
  return rows.filter((transaction) => !transaction.deletedAt);
}

/** Soft delete; the record and its history remain available for undo or audit. */
export async function softDeleteTransaction(id: string): Promise<Transaction | undefined> {
  const now = new Date().toISOString();
  return getDb().transaction('rw', getDb().transactions, async () => {
    const existing = await getDb().transactions.get(id);
    if (!existing || existing.deletedAt) return existing;
    const updated: Transaction = { ...existing, deletedAt: now, updatedAt: now };
    await getDb().transactions.put(updated);
    return updated;
  });
}
