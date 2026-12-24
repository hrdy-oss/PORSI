/** Domain types for Porsi. Field names follow PORSI_Master_PRD.md §9. */

export type FinancialMode = 'student' | 'income';

export type AllocationBucket = 'needs' | 'wants';

export type TransactionType = 'income' | 'expense' | 'savings_deposit' | 'emergency_withdrawal';
export type PaymentMethod = 'cash' | 'e-wallet' | 'debit' | 'credit' | 'transfer' | 'other';

export type PeriodType = 'daily' | 'weekly' | 'monthly' | 'custom';

export type GoalStatus = 'active' | 'completed' | 'archived';

export type SavingsDestination = 'goal' | 'emergency' | 'unassigned';

export type DailyCheckInStatus =
  'pending' | 'completed_with_expenses' | 'completed_without_expenses';

/** Fixed allocation percentages. Never editable (PRD §3.1). */
export const ALLOCATION = {
  needs: 50,
  wants: 30,
  savings: 20,
} as const;

export interface UserProfile {
  id: string;
  mode: FinancialMode;
  onboardingCompleted: boolean;
  locale: 'id-ID';
  currency: 'IDR';
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  allocation?: AllocationBucket;
  categoryId?: string;
  incomeSourceId?: string;
  paymentMethod?: PaymentMethod;
  occurredAt: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface IncomeAllocation {
  id: string;
  incomeTransactionId: string;
  needsAmount: number;
  wantsAmount: number;
  savingsAmount: number;
  pendingSavingsAmount: number;
  confirmedSavingsAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPeriod {
  id: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  deadline?: string;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsDeposit {
  id: string;
  transactionId: string;
  allocationId: string;
  destinationType: SavingsDestination;
  destinationId?: string;
  amount: number;
  depositedAt: string;
  createdAt: string;
}

export interface DailyCheckIn {
  id: string;
  localDate: string;
  timezone: string;
  status: DailyCheckInStatus;
  completedAt?: string;
  updatedAt: string;
}

export interface ReminderSettings {
  enabled: boolean;
  localTime: string;
  timezone: string;
  dailyCheckInEnabled: boolean;
  budgetAlertsEnabled: boolean;
  savingsRemindersEnabled: boolean;
  updatedAt: string;
}

export interface EmergencyWithdrawal {
  id: string;
  transactionId: string;
  amount: number;
  reason: string;
  withdrawnAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  allocation: AllocationBucket;
  mode: FinancialMode;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeSource {
  id: string;
  slug: string;
  name: string;
  mode: FinancialMode;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Separate from budgeting calculations (PRD §3.3). */
export interface OpeningCashRecord {
  id: string;
  amount: number;
  recordedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: 'app';
  periodType: PeriodType;
  hideAmounts: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Stored record with a document key; the settings payload matches PRD §9. */
export interface ReminderSettingsRecord extends ReminderSettings {
  id: 'default';
}

export interface MetaRecord {
  key: string;
  value: string;
}
