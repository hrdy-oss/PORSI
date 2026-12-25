import { z } from 'zod';
import { getDb } from '@/db/database';
import { MAX_INCOME_AMOUNT } from '@/engines/allocation/allocateIncome';
import { notifyDataChanged } from '@/lib/dataVersion';
import { dateKeyToOccurredAt, isValidDateKey } from '@/lib/dates';
import { listAllAllocations } from '@/repositories/allocationRepository';
import { listGoals } from '@/repositories/goalRepository';
import { listEmergencyWithdrawals, listSavingsDeposits } from '@/repositories/savingsRepository';
import type {
  EmergencyWithdrawal,
  IncomeAllocation,
  SavingsGoal,
  Transaction,
} from '@/types/domain';

const amountSchema = z
  .number()
  .int('Nominal harus berupa angka bulat rupiah.')
  .positive('Nominal harus lebih dari Rp0.')
  .max(MAX_INCOME_AMOUNT, 'Nominal terlalu besar.');
const depositSchema = z
  .object({
    amount: amountSchema,
    allocationId: z.string().min(1, 'Pilih alokasi pemasukan.'),
    destinationType: z.enum(['goal', 'emergency', 'unassigned']),
    destinationId: z.string().optional(),
    dateKey: z.string().refine(isValidDateKey, 'Tanggal setoran tidak valid.'),
  })
  .superRefine((value, context) => {
    if (value.destinationType === 'goal' && !value.destinationId) {
      context.addIssue({
        code: 'custom',
        path: ['destinationId'],
        message: 'Pilih target tabungan.',
      });
    }
    if (value.destinationType !== 'goal' && value.destinationId) {
      context.addIssue({
        code: 'custom',
        path: ['destinationId'],
        message: 'Tujuan ini tidak memakai target.',
      });
    }
  });
const goalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Beri nama target tabungan.')
    .max(80, 'Nama target maksimal 80 karakter.'),
  targetAmount: amountSchema,
  deadline: z
    .string()
    .refine((value) => value === '' || isValidDateKey(value), 'Tanggal target tidak valid.')
    .optional(),
});
const withdrawalSchema = z.object({
  amount: amountSchema,
  reason: z
    .string()
    .trim()
    .min(1, 'Tulis alasan penarikan.')
    .max(300, 'Alasan maksimal 300 karakter.'),
  dateKey: z.string().refine(isValidDateKey, 'Tanggal penarikan tidak valid.'),
});

export type CreateDepositInput = z.input<typeof depositSchema>;
export type CreateGoalInput = z.input<typeof goalSchema>;
export type CreateWithdrawalInput = z.input<typeof withdrawalSchema>;

export interface PendingAllocationOption {
  allocationId: string;
  incomeDescription: string;
  incomeDate: string;
  pendingAmount: number;
}

export interface SavingsOverview {
  pendingAmount: number;
  confirmedAmount: number;
  emergencyBalance: number;
  pendingAllocations: PendingAllocationOption[];
  goals: Array<SavingsGoal & { contributedAmount: number }>;
  deposits: Awaited<ReturnType<typeof listSavingsDeposits>>;
  withdrawals: Awaited<ReturnType<typeof listEmergencyWithdrawals>>;
}

const timestampNow = () => new Date().toISOString();

function assertAllocationState(allocation: IncomeAllocation) {
  const values = [
    allocation.savingsAmount,
    allocation.pendingSavingsAmount,
    allocation.confirmedSavingsAmount,
  ];
  if (
    values.some((value) => !Number.isSafeInteger(value) || value < 0) ||
    allocation.pendingSavingsAmount + allocation.confirmedSavingsAmount !== allocation.savingsAmount
  ) {
    throw new Error(
      'Data alokasi tabungan tidak konsisten. Periksa data pemasukan sebelum melanjutkan.',
    );
  }
}

async function emergencyBalanceInTransaction(): Promise<number> {
  const [deposits, withdrawals] = await Promise.all([
    getDb().deposits.where('destinationType').equals('emergency').toArray(),
    getDb().emergencyWithdrawals.toArray(),
  ]);
  return (
    deposits.reduce((sum, row) => sum + row.amount, 0) -
    withdrawals.reduce((sum, row) => sum + row.amount, 0)
  );
}

export async function getSavingsOverview(): Promise<SavingsOverview> {
  const [allocations, transactions, deposits, withdrawals, goals] = await Promise.all([
    listAllAllocations(),
    getDb().transactions.toArray(),
    listSavingsDeposits(),
    listEmergencyWithdrawals(),
    listGoals(),
  ]);
  const incomeById = new Map(
    transactions
      .filter((row) => row.type === 'income' && !row.deletedAt)
      .map((row) => [row.id, row]),
  );
  const pendingAllocations = allocations.flatMap((allocation) => {
    const income = incomeById.get(allocation.incomeTransactionId);
    if (!income || allocation.pendingSavingsAmount <= 0) return [];
    return [
      {
        allocationId: allocation.id,
        incomeDescription: income.title,
        incomeDate: income.occurredAt,
        pendingAmount: allocation.pendingSavingsAmount,
      },
    ];
  });
  const goalTotals = new Map<string, number>();
  for (const deposit of deposits) {
    if (deposit.destinationType === 'goal' && deposit.destinationId) {
      goalTotals.set(
        deposit.destinationId,
        (goalTotals.get(deposit.destinationId) ?? 0) + deposit.amount,
      );
    }
  }
  return {
    pendingAmount: pendingAllocations.reduce((sum, row) => sum + row.pendingAmount, 0),
    confirmedAmount: deposits.reduce((sum, row) => sum + row.amount, 0),
    emergencyBalance:
      deposits
        .filter((row) => row.destinationType === 'emergency')
        .reduce((sum, row) => sum + row.amount, 0) -
      withdrawals.reduce((sum, row) => sum + row.amount, 0),
    pendingAllocations,
    goals: goals.map((goal) => ({ ...goal, contributedAmount: goalTotals.get(goal.id) ?? 0 })),
    deposits,
    withdrawals,
  };
}

export async function createSavingsDeposit(input: CreateDepositInput) {
  const parsed = depositSchema.parse(input);
  const db = getDb();
  const timestamp = timestampNow();
  const depositedAt = dateKeyToOccurredAt(parsed.dateKey, new Date());
  const result = await db.transaction(
    'rw',
    [db.transactions, db.allocations, db.deposits, db.goals],
    async () => {
      const allocation = await db.allocations.get(parsed.allocationId);
      if (!allocation) throw new Error('Alokasi pemasukan tidak ditemukan.');
      assertAllocationState(allocation);
      const income = await db.transactions.get(allocation.incomeTransactionId);
      if (!income || income.deletedAt || income.type !== 'income') {
        throw new Error('Pemasukan terkait tidak aktif. Setoran tidak dapat dicatat.');
      }
      if (parsed.amount > allocation.pendingSavingsAmount) {
        throw new Error(
          `Setoran melebihi sisa rencana tabungan (${allocation.pendingSavingsAmount.toLocaleString('id-ID')}).`,
        );
      }
      let destinationLabel = 'Tabungan belum dialokasikan';
      if (parsed.destinationType === 'goal') {
        const goal = parsed.destinationId ? await db.goals.get(parsed.destinationId) : undefined;
        if (!goal || goal.status !== 'active')
          throw new Error('Pilih target tabungan yang masih aktif.');
        destinationLabel = `Target ${goal.title}`;
        const prior = await db.deposits.where('destinationId').equals(goal.id).toArray();
        const contributed = prior
          .filter((row) => row.destinationType === 'goal')
          .reduce((sum, row) => sum + row.amount, 0);
        if (contributed + parsed.amount >= goal.targetAmount) {
          await db.goals.put({ ...goal, status: 'completed', updatedAt: timestamp });
        }
      } else if (parsed.destinationType === 'emergency') {
        destinationLabel = 'Dana darurat';
      }
      const transactionId = crypto.randomUUID();
      const transaction: Transaction = {
        id: transactionId,
        type: 'savings_deposit',
        amount: parsed.amount,
        title: `Setoran tabungan - ${destinationLabel}`,
        occurredAt: depositedAt,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const deposit = {
        id: crypto.randomUUID(),
        transactionId,
        allocationId: allocation.id,
        destinationType: parsed.destinationType,
        ...(parsed.destinationId ? { destinationId: parsed.destinationId } : {}),
        amount: parsed.amount,
        depositedAt,
        createdAt: timestamp,
      };
      await db.transactions.add(transaction);
      await db.deposits.add(deposit);
      await db.allocations.put({
        ...allocation,
        pendingSavingsAmount: allocation.pendingSavingsAmount - parsed.amount,
        confirmedSavingsAmount: allocation.confirmedSavingsAmount + parsed.amount,
        updatedAt: timestamp,
      });
      return { transaction, deposit };
    },
  );
  notifyDataChanged();
  return result;
}

export async function createSavingsGoal(input: CreateGoalInput): Promise<SavingsGoal> {
  const parsed = goalSchema.parse(input);
  const timestamp = timestampNow();
  const goal: SavingsGoal = {
    id: crypto.randomUUID(),
    title: parsed.title,
    targetAmount: parsed.targetAmount,
    ...(parsed.deadline ? { deadline: parsed.deadline } : {}),
    status: 'active',
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await getDb().goals.add(goal);
  notifyDataChanged();
  return goal;
}

export async function setSavingsGoalArchived(id: string, archived: boolean): Promise<SavingsGoal> {
  const db = getDb();
  const updated = await db.transaction('rw', [db.goals, db.deposits], async () => {
    const goal = await db.goals.get(id);
    if (!goal) throw new Error('Target tabungan tidak ditemukan.');
    const deposits = await db.deposits.where('destinationId').equals(id).toArray();
    const contributed = deposits
      .filter((row) => row.destinationType === 'goal')
      .reduce((sum, row) => sum + row.amount, 0);
    const next: SavingsGoal = {
      ...goal,
      status: archived ? 'archived' : contributed >= goal.targetAmount ? 'completed' : 'active',
      updatedAt: timestampNow(),
    };
    await db.goals.put(next);
    return next;
  });
  notifyDataChanged();
  return updated;
}
export async function createEmergencyWithdrawal(input: CreateWithdrawalInput) {
  const parsed = withdrawalSchema.parse(input);
  const db = getDb();
  const timestamp = timestampNow();
  const withdrawnAt = dateKeyToOccurredAt(parsed.dateKey, new Date());
  const result = await db.transaction(
    'rw',
    [db.transactions, db.deposits, db.emergencyWithdrawals],
    async () => {
      const balance = await emergencyBalanceInTransaction();
      if (parsed.amount > balance) {
        throw new Error(
          `Penarikan melebihi saldo dana darurat (${balance.toLocaleString('id-ID')}).`,
        );
      }
      const transactionId = crypto.randomUUID();
      const transaction: Transaction = {
        id: transactionId,
        type: 'emergency_withdrawal',
        amount: parsed.amount,
        title: 'Penarikan dana darurat',
        note: parsed.reason,
        occurredAt: withdrawnAt,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const withdrawal: EmergencyWithdrawal = {
        id: crypto.randomUUID(),
        transactionId,
        amount: parsed.amount,
        reason: parsed.reason,
        withdrawnAt,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await db.transactions.add(transaction);
      await db.emergencyWithdrawals.add(withdrawal);
      return { transaction, withdrawal };
    },
  );
  notifyDataChanged();
  return result;
}
