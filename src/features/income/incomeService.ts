import { z } from 'zod';
import { getDb } from '@/db/database';
import { allocateIncome, MAX_INCOME_AMOUNT } from '@/engines/allocation/allocateIncome';
import { notifyDataChanged } from '@/lib/dataVersion';
import { getIncomeSourceById } from '@/repositories/catalogRepository';
import type { FinancialMode, IncomeAllocation, Transaction } from '@/types/domain';

export const createIncomeSchema = z.object({
  amount: z
    .number({ error: 'Masukkan nominal pemasukan.' })
    .int('Nominal harus berupa angka bulat rupiah.')
    .positive('Nominal harus lebih dari Rp0.')
    .max(MAX_INCOME_AMOUNT, 'Nominal pemasukan terlalu besar.'),
  sourceId: z.string().min(1, 'Pilih sumber pemasukan.'),
  description: z.string().trim().min(1, 'Tulis keterangan pemasukan ini.'),
  occurredAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Tanggal pemasukan tidak valid.',
  }),
  note: z.string().trim().optional(),
  mode: z.enum(['student', 'income']).optional(),
});

export type CreateIncomeInput = z.input<typeof createIncomeSchema>;

export interface CreatedIncome {
  transaction: Transaction;
  allocation: IncomeAllocation;
}

/**
 * Persists an income transaction with exactly one fixed allocation and its pending
 * savings plan. The unique incomeTransactionId index prevents duplicate allocations.
 */
export async function createIncomeWithAllocation(input: CreateIncomeInput): Promise<CreatedIncome> {
  const parsed = createIncomeSchema.parse(input);
  const source = await getIncomeSourceById(parsed.sourceId);
  if (!source) throw new Error('Sumber pemasukan tidak ditemukan.');
  if (parsed.mode && source.mode !== parsed.mode) {
    throw new Error('Sumber pemasukan tidak sesuai dengan mode keuangan saat ini.');
  }

  const now = new Date();
  const timestamp = now.toISOString();
  const amounts = allocateIncome(parsed.amount);

  const transaction: Transaction = {
    id: crypto.randomUUID(),
    type: 'income',
    amount: parsed.amount,
    title: parsed.description,
    incomeSourceId: parsed.sourceId,
    occurredAt: parsed.occurredAt,
    ...(parsed.note ? { note: parsed.note } : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const allocation: IncomeAllocation = {
    id: crypto.randomUUID(),
    incomeTransactionId: transaction.id,
    needsAmount: amounts.needs,
    wantsAmount: amounts.wants,
    savingsAmount: amounts.savings,
    pendingSavingsAmount: amounts.savings,
    confirmedSavingsAmount: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const db = getDb();
  await db.transaction('rw', db.transactions, db.allocations, async () => {
    await db.transactions.add(transaction);
    await db.allocations.add(allocation);
  });

  notifyDataChanged();
  return { transaction, allocation };
}

export function modeAllowsSource(mode: FinancialMode, sourceMode: FinancialMode): boolean {
  return mode === sourceMode;
}
