import { z } from 'zod';
import { getDb } from '@/db/database';
import { allocateIncome, MAX_INCOME_AMOUNT } from '@/engines/allocation/allocateIncome';
import { createIncomeWithAllocation } from '@/features/income/incomeService';
import { formatRupiah } from '@/lib/currency';
import { notifyDataChanged } from '@/lib/dataVersion';
import { dateKeyToOccurredAt, isValidDateKey, toLocalDateKey } from '@/lib/dates';
import { getByIncomeTransactionId } from '@/repositories/allocationRepository';
import {
  getCategoryById,
  getIncomeSourceById,
  listAllCategories,
  listAllIncomeSources,
  listCategoriesByMode,
  listIncomeSourcesByMode,
} from '@/repositories/catalogRepository';
import { getProfile } from '@/repositories/profileRepository';
import {
  getTransactionById,
  listAllActive,
  putTransaction,
} from '@/repositories/transactionRepository';
import type {
  AllocationBucket,
  Category,
  FinancialMode,
  IncomeAllocation,
  IncomeSource,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '@/types/domain';

export const PAYMENT_METHOD_VALUES = [
  'cash',
  'e-wallet',
  'debit',
  'credit',
  'transfer',
  'other',
] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  'e-wallet': 'Dompet digital',
  debit: 'Kartu debit',
  credit: 'Kartu kredit',
  transfer: 'Transfer bank',
  other: 'Lainnya',
};

export const PAYMENT_METHOD_OPTIONS: ReadonlyArray<{ value: PaymentMethod; label: string }> = (
  PAYMENT_METHOD_VALUES as readonly PaymentMethod[]
).map((value) => ({ value, label: PAYMENT_METHOD_LABELS[value] }));

function amountSchema(emptyMessage: string) {
  return z
    .number({ error: emptyMessage })
    .int('Nominal harus berupa angka bulat rupiah.')
    .positive('Nominal harus lebih dari Rp0.')
    .max(MAX_INCOME_AMOUNT, 'Nominal terlalu besar.');
}

const noteSchema = z.string().trim().max(300, 'Catatan maksimal 300 karakter.').optional();

const expenseInputSchema = z.object({
  amount: amountSchema('Masukkan nominal pengeluaran.'),
  description: z
    .string({ error: 'Ceritakan pengeluaran ini untuk apa.' })
    .trim()
    .min(1, 'Ceritakan pengeluaran ini untuk apa.'),
  allocation: z.enum(['needs', 'wants'], { error: 'Pilih jenis pengeluaran.' }),
  categoryId: z
    .string({ error: 'Pilih kategori yang sesuai.' })
    .min(1, 'Pilih kategori yang sesuai.'),
  dateKey: z.string().refine(isValidDateKey, 'Tanggal pengeluaran tidak valid.'),
  paymentMethod: z.enum(PAYMENT_METHOD_VALUES).optional(),
  note: noteSchema,
});

const incomeInputSchema = z.object({
  amount: amountSchema('Masukkan nominal pemasukan.'),
  sourceId: z.string({ error: 'Pilih sumber pemasukan.' }).min(1, 'Pilih sumber pemasukan.'),
  description: z
    .string({ error: 'Tulis keterangan pemasukan ini.' })
    .trim()
    .min(1, 'Tulis keterangan pemasukan ini.'),
  dateKey: z.string().refine(isValidDateKey, 'Tanggal pemasukan tidak valid.'),
  note: noteSchema,
});

export type ExpenseInput = z.input<typeof expenseInputSchema>;
export type IncomeInput = z.input<typeof incomeInputSchema>;
export type ParsedExpenseInput = z.output<typeof expenseInputSchema>;
export type ParsedIncomeInput = z.output<typeof incomeInputSchema>;
export type TransactionFieldErrors = Partial<
  Record<
    | 'amount'
    | 'description'
    | 'allocation'
    | 'categoryId'
    | 'sourceId'
    | 'dateKey'
    | 'note'
    | 'paymentMethod',
    string
  >
>;

/** Loose form draft: raw controlled values before Zod normalization. */
export interface ExpenseDraft {
  amount?: number | null;
  description: string;
  allocation?: AllocationBucket | null;
  categoryId?: string | null;
  dateKey: string;
  paymentMethod?: PaymentMethod | '' | null;
  note?: string | null;
}

export interface IncomeDraft {
  amount?: number | null;
  sourceId?: string | null;
  description: string;
  dateKey: string;
  note?: string | null;
}

export type ValidationResult<T> =
  { success: true; data: T } | { success: false; errors: TransactionFieldErrors };

/** Maps Zod issues to one user-facing message per field. Non-field errors are ignored. */
export function toFieldErrors(error: z.ZodError): TransactionFieldErrors {
  const errors: TransactionFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key !== 'string') continue;
    if (key in errors) continue;
    const field = key as keyof TransactionFieldErrors;
    if (
      field === 'amount' ||
      field === 'description' ||
      field === 'allocation' ||
      field === 'categoryId' ||
      field === 'sourceId' ||
      field === 'dateKey' ||
      field === 'note' ||
      field === 'paymentMethod'
    ) {
      errors[field] = issue.message;
    }
  }
  return errors;
}

/** Normalizes a raw form draft and validates it; empty optional fields are omitted. */
export function parseExpenseDraft(draft: ExpenseDraft): ValidationResult<ParsedExpenseInput> {
  const result = expenseInputSchema.safeParse({
    amount: draft.amount ?? undefined,
    description: draft.description,
    allocation: draft.allocation ?? undefined,
    categoryId: draft.categoryId ?? undefined,
    dateKey: draft.dateKey,
    paymentMethod: draft.paymentMethod ? draft.paymentMethod : undefined,
    note: draft.note?.trim() ? draft.note : undefined,
  });
  return result.success
    ? { success: true, data: result.data }
    : { success: false, errors: toFieldErrors(result.error) };
}

export function parseIncomeDraft(draft: IncomeDraft): ValidationResult<ParsedIncomeInput> {
  const result = incomeInputSchema.safeParse({
    amount: draft.amount ?? undefined,
    sourceId: draft.sourceId ?? undefined,
    description: draft.description,
    dateKey: draft.dateKey,
    note: draft.note?.trim() ? draft.note : undefined,
  });
  return result.success
    ? { success: true, data: result.data }
    : { success: false, errors: toFieldErrors(result.error) };
}

export function validateExpenseInput(input: ExpenseDraft): TransactionFieldErrors {
  const result = parseExpenseDraft(input);
  return result.success ? {} : result.errors;
}

export function validateIncomeInput(input: IncomeDraft): TransactionFieldErrors {
  const result = parseIncomeDraft(input);
  return result.success ? {} : result.errors;
}

export interface TransactionView {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  occurredAt: string;
  localDate: string;
  allocation?: AllocationBucket;
  categoryId?: string;
  categoryName?: string;
  incomeSourceId?: string;
  sourceName?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
}

export interface AllocationDetail {
  needsAmount: number;
  wantsAmount: number;
  savingsAmount: number;
  pendingSavingsAmount: number;
  confirmedSavingsAmount: number;
}

export interface TransactionDetail extends TransactionView {
  createdAt: string;
  updatedAt: string;
  allocationDetail?: AllocationDetail;
}

export type TransactionFormContext =
  | { status: 'not_found' }
  | {
      status: 'ready';
      mode: FinancialMode;
      categories: Category[];
      sources: IncomeSource[];
      existing?: Transaction;
      existingAllocation?: IncomeAllocation;
    };

function sortCategories(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

function sortSources(sources: IncomeSource[]): IncomeSource[] {
  return [...sources].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/**
 * Loads everything the income/expense form needs: current mode catalogs and,
 * when editing, the existing record plus its original category/source so labels
 * are preserved even after a mode switch.
 */
export async function getTransactionFormContext(
  editTransactionId?: string,
): Promise<TransactionFormContext> {
  const profile = await getProfile();
  if (!profile) throw new Error('Profil belum tersedia.');
  const [modeCategories, modeSources] = await Promise.all([
    listCategoriesByMode(profile.mode),
    listIncomeSourcesByMode(profile.mode),
  ]);

  let categories = modeCategories;
  let sources = modeSources;

  if (!editTransactionId) {
    return {
      status: 'ready',
      mode: profile.mode,
      categories: sortCategories(categories),
      sources: sortSources(sources),
    };
  }

  const existing = await getTransactionById(editTransactionId);
  if (!existing || existing.deletedAt) return { status: 'not_found' };

  if (existing.categoryId && !categories.some((category) => category.id === existing.categoryId)) {
    const original = await getCategoryById(existing.categoryId);
    if (original) categories = [...categories, original];
  }
  if (existing.incomeSourceId && !sources.some((source) => source.id === existing.incomeSourceId)) {
    const original = await getIncomeSourceById(existing.incomeSourceId);
    if (original) sources = [...sources, original];
  }

  const existingAllocation =
    existing.type === 'income' ? await getByIncomeTransactionId(existing.id) : undefined;

  return {
    status: 'ready',
    mode: profile.mode,
    categories: sortCategories(categories),
    sources: sortSources(sources),
    existing,
    ...(existingAllocation ? { existingAllocation } : {}),
  };
}

/** Creates a new expense. Category must belong to the current mode and chosen bucket. */
export async function createExpense(input: ExpenseInput): Promise<Transaction> {
  const parsed = expenseInputSchema.parse(input);
  const [profile, category] = await Promise.all([getProfile(), getCategoryById(parsed.categoryId)]);
  if (!profile) throw new Error('Profil belum tersedia.');
  if (!category || category.mode !== profile.mode || category.allocation !== parsed.allocation) {
    throw new Error(
      'Pilih kategori yang sesuai dengan jenis pengeluaran dan mode keuangan saat ini.',
    );
  }

  const now = new Date();
  const timestamp = now.toISOString();
  const transaction: Transaction = {
    id: crypto.randomUUID(),
    type: 'expense',
    amount: parsed.amount,
    title: parsed.description,
    allocation: parsed.allocation,
    categoryId: category.id,
    ...(parsed.paymentMethod ? { paymentMethod: parsed.paymentMethod } : {}),
    occurredAt: dateKeyToOccurredAt(parsed.dateKey, now),
    ...(parsed.note ? { note: parsed.note } : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await putTransaction(transaction);
  notifyDataChanged();
  return transaction;
}

/** Edits an expense. A transaction recorded before a mode switch keeps its original category. */
export async function updateExpense(id: string, input: ExpenseInput): Promise<Transaction> {
  const parsed = expenseInputSchema.parse(input);
  const [existing, profile, category] = await Promise.all([
    getTransactionById(id),
    getProfile(),
    getCategoryById(parsed.categoryId),
  ]);
  if (!existing || existing.deletedAt || existing.type !== 'expense') {
    throw new Error('Transaksi tidak ditemukan.');
  }
  if (!profile) throw new Error('Profil belum tersedia.');
  if (
    !category ||
    category.allocation !== parsed.allocation ||
    (category.mode !== profile.mode && category.id !== existing.categoryId)
  ) {
    throw new Error(
      'Pilih kategori yang sesuai dengan jenis pengeluaran dan mode keuangan saat ini.',
    );
  }

  const now = new Date();
  const timestamp = now.toISOString();
  const occurredAt =
    toLocalDateKey(new Date(existing.occurredAt)) === parsed.dateKey
      ? existing.occurredAt
      : dateKeyToOccurredAt(parsed.dateKey, now);

  const updated: Transaction = {
    id: existing.id,
    type: 'expense',
    amount: parsed.amount,
    title: parsed.description,
    allocation: parsed.allocation,
    categoryId: category.id,
    ...(parsed.paymentMethod ? { paymentMethod: parsed.paymentMethod } : {}),
    occurredAt,
    ...(parsed.note ? { note: parsed.note } : {}),
    createdAt: existing.createdAt,
    updatedAt: timestamp,
  };

  await putTransaction(updated);
  notifyDataChanged();
  return updated;
}

/** Creates income through the same fixed-allocation path used by onboarding. */
export async function createIncome(input: IncomeInput) {
  const parsed = incomeInputSchema.parse(input);
  const profile = await getProfile();
  if (!profile) throw new Error('Profil belum tersedia.');
  const source = await getIncomeSourceById(parsed.sourceId);
  if (!source || source.mode !== profile.mode) {
    throw new Error('Sumber pemasukan tidak sesuai dengan mode keuangan saat ini.');
  }

  const now = new Date();
  return createIncomeWithAllocation({
    amount: parsed.amount,
    sourceId: parsed.sourceId,
    description: parsed.description,
    occurredAt: dateKeyToOccurredAt(parsed.dateKey, now),
    ...(parsed.note ? { note: parsed.note } : {}),
    mode: profile.mode,
  });
}

function getConsistentConfirmedSavings(allocation: IncomeAllocation): number {
  const confirmed = allocation.confirmedSavingsAmount;
  if (!Number.isSafeInteger(confirmed) || confirmed < 0 || confirmed > allocation.savingsAmount) {
    throw new Error(
      'Data tabungan terkonfirmasi tidak konsisten. Pemasukan ini belum dapat dikoreksi atau dihapus.',
    );
  }
  return confirmed;
}
/**
 * Edits income and recalculates the fixed 50/30/20 split atomically.
 * Confirmed savings are never reduced or removed silently: if the revised plan
 * would hold less than what is already confirmed, the edit is rejected.
 */
export async function updateIncome(id: string, input: IncomeInput) {
  const parsed = incomeInputSchema.parse(input);
  const now = new Date();
  const timestamp = now.toISOString();
  const db = getDb();

  const result = await db.transaction(
    'rw',
    [db.transactions, db.allocations, db.incomeSources, db.profile],
    async () => {
      const existing = await getTransactionById(id);
      if (!existing || existing.deletedAt || existing.type !== 'income') {
        throw new Error('Transaksi tidak ditemukan.');
      }
      const profile = await getProfile();
      if (!profile) throw new Error('Profil belum tersedia.');
      const source = await getIncomeSourceById(parsed.sourceId);
      if (!source) throw new Error('Sumber pemasukan tidak ditemukan.');
      if (source.mode !== profile.mode && source.id !== existing.incomeSourceId) {
        throw new Error('Sumber pemasukan tidak sesuai dengan mode keuangan saat ini.');
      }
      const allocation = await getByIncomeTransactionId(existing.id);
      if (!allocation) {
        throw new Error('Alokasi pemasukan tidak ditemukan. Data perlu dipulihkan.');
      }

      const amounts = allocateIncome(parsed.amount);
      const confirmed = getConsistentConfirmedSavings(allocation);
      if (confirmed > amounts.savings) {
        throw new Error(
          `Tabungan yang sudah dikonfirmasi (${formatRupiah(confirmed)}) melebihi rencana tabungan baru (${formatRupiah(amounts.savings)}). Selesaikan koreksi tabungan sebelum mengubah pemasukan ini.`,
        );
      }

      const occurredAt =
        toLocalDateKey(new Date(existing.occurredAt)) === parsed.dateKey
          ? existing.occurredAt
          : dateKeyToOccurredAt(parsed.dateKey, now);

      const transaction: Transaction = {
        id: existing.id,
        type: 'income',
        amount: parsed.amount,
        title: parsed.description,
        incomeSourceId: source.id,
        occurredAt,
        ...(parsed.note ? { note: parsed.note } : {}),
        createdAt: existing.createdAt,
        updatedAt: timestamp,
      };

      const nextAllocation: IncomeAllocation = {
        ...allocation,
        needsAmount: amounts.needs,
        wantsAmount: amounts.wants,
        savingsAmount: amounts.savings,
        pendingSavingsAmount: amounts.savings - confirmed,
        confirmedSavingsAmount: confirmed,
        updatedAt: timestamp,
      };

      await getDb().transactions.put(transaction);
      await getDb().allocations.put(nextAllocation);
      return { transaction, allocation: nextAllocation };
    },
  );

  notifyDataChanged();
  return result;
}

/**
 * Soft-deletes a transaction so it leaves totals and history but can still be undone.
 * An income with confirmed savings cannot be deleted; those savings are never discarded silently.
 */
export async function deleteTransaction(id: string): Promise<Transaction> {
  const db = getDb();
  const deleted = await db.transaction('rw', [db.transactions, db.allocations], async () => {
    const existing = await getTransactionById(id);
    if (!existing || existing.deletedAt) {
      throw new Error('Transaksi tidak ditemukan atau sudah dihapus.');
    }
    if (existing.type === 'savings_deposit' || existing.type === 'emergency_withdrawal') {
      throw new Error('Riwayat setoran dan penarikan tabungan tidak dapat dihapus dari transaksi.');
    }
    if (existing.type === 'income') {
      const allocation = await getByIncomeTransactionId(existing.id);
      const confirmed = allocation ? getConsistentConfirmedSavings(allocation) : 0;
      if (confirmed > 0) {
        throw new Error(
          `Pemasukan ini sudah memiliki tabungan terkonfirmasi sebesar ${formatRupiah(confirmed)}. Selesaikan koreksi tabungan sebelum menghapusnya.`,
        );
      }
    }
    const timestamp = new Date().toISOString();
    const record: Transaction = { ...existing, deletedAt: timestamp, updatedAt: timestamp };
    await getDb().transactions.put(record);
    return record;
  });

  notifyDataChanged();
  return deleted;
}

/** Restores a just-deleted transaction. Its allocation was retained, so income undo is exact. */
export async function restoreTransaction(id: string): Promise<Transaction> {
  const timestamp = new Date().toISOString();
  const restored = await getDb().transaction('rw', getDb().transactions, async () => {
    const existing = await getTransactionById(id);
    if (!existing) throw new Error('Transaksi tidak ditemukan.');
    if (!existing.deletedAt) return existing;
    const record: Transaction = { ...existing, updatedAt: timestamp };
    delete record.deletedAt;
    await putTransaction(record);
    return record;
  });

  notifyDataChanged();
  return restored;
}

function toView(
  transaction: Transaction,
  categoryNames: Map<string, string>,
  sourceNames: Map<string, string>,
): TransactionView {
  const categoryName = transaction.categoryId
    ? categoryNames.get(transaction.categoryId)
    : undefined;
  const sourceName = transaction.incomeSourceId
    ? sourceNames.get(transaction.incomeSourceId)
    : undefined;

  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    title: transaction.title,
    occurredAt: transaction.occurredAt,
    localDate: toLocalDateKey(new Date(transaction.occurredAt)),
    ...(transaction.allocation ? { allocation: transaction.allocation } : {}),
    ...(transaction.categoryId ? { categoryId: transaction.categoryId } : {}),
    ...(categoryName ? { categoryName } : {}),
    ...(transaction.incomeSourceId ? { incomeSourceId: transaction.incomeSourceId } : {}),
    ...(sourceName ? { sourceName } : {}),
    ...(transaction.paymentMethod ? { paymentMethod: transaction.paymentMethod } : {}),
    ...(transaction.note ? { note: transaction.note } : {}),
  };
}

/** Active transactions for history, newest first, with labels resolved from stored IDs. */
export async function listTransactionHistory(): Promise<TransactionView[]> {
  const [transactions, categories, sources] = await Promise.all([
    listAllActive(),
    listAllCategories(),
    listAllIncomeSources(),
  ]);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  return transactions.map((transaction) => toView(transaction, categoryNames, sourceNames));
}

/** Full detail for the detail sheet, including income allocation if present. */
export async function getTransactionDetail(id: string): Promise<TransactionDetail | null> {
  const transaction = await getTransactionById(id);
  if (!transaction || transaction.deletedAt) return null;

  const [categories, sources, allocation] = await Promise.all([
    listAllCategories(),
    listAllIncomeSources(),
    transaction.type === 'income' ? getByIncomeTransactionId(id) : Promise.resolve(undefined),
  ]);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  const view = toView(transaction, categoryNames, sourceNames);

  return {
    ...view,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
    ...(allocation
      ? {
          allocationDetail: {
            needsAmount: allocation.needsAmount,
            wantsAmount: allocation.wantsAmount,
            savingsAmount: allocation.savingsAmount,
            pendingSavingsAmount: allocation.pendingSavingsAmount,
            confirmedSavingsAmount: allocation.confirmedSavingsAmount,
          },
        }
      : {}),
  };
}
