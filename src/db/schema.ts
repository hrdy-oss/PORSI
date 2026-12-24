import Dexie, { type EntityTable } from 'dexie';
import type {
  AppSettings,
  BudgetPeriod,
  Category,
  DailyCheckIn,
  EmergencyWithdrawal,
  IncomeAllocation,
  IncomeSource,
  MetaRecord,
  OpeningCashRecord,
  ReminderSettingsRecord,
  SavingsDeposit,
  SavingsGoal,
  Transaction,
  UserProfile,
} from '@/types/domain';

export const SCHEMA_VERSION = 1;

/**
 * Local-first database. Only the repository layer may import this module.
 * Every table stores plain JSON-serialisable objects and fixed string keys,
 * so a future cloud adapter can mirror the same shapes.
 *
 * Indexes follow PRD §9:
 * - transactions: occurredAt, type, allocation, categoryId, incomeSourceId, deletedAt
 * - allocations: unique incomeTransactionId (one allocation per income)
 * - checkIns: unique localDate
 * - deposits: transactionId, allocationId, destinationType, destinationId
 */
export class PorsiDatabase extends Dexie {
  profile!: EntityTable<UserProfile, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  incomeSources!: EntityTable<IncomeSource, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  allocations!: EntityTable<IncomeAllocation, 'id'>;
  budgetPeriods!: EntityTable<BudgetPeriod, 'id'>;
  goals!: EntityTable<SavingsGoal, 'id'>;
  deposits!: EntityTable<SavingsDeposit, 'id'>;
  emergencyWithdrawals!: EntityTable<EmergencyWithdrawal, 'id'>;
  checkIns!: EntityTable<DailyCheckIn, 'id'>;
  reminders!: EntityTable<ReminderSettingsRecord, 'id'>;
  openingCash!: EntityTable<OpeningCashRecord, 'id'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name = 'porsi') {
    super(name);

    this.version(SCHEMA_VERSION).stores({
      profile: 'id',
      settings: 'id',
      categories: 'id, slug, mode, allocation',
      incomeSources: 'id, slug, mode',
      transactions: 'id, type, occurredAt, allocation, categoryId, incomeSourceId, deletedAt',
      allocations: 'id, &incomeTransactionId',
      budgetPeriods: 'id, status, startDate, endDate',
      goals: 'id, status',
      deposits: 'id, transactionId, allocationId, destinationType, destinationId',
      emergencyWithdrawals: 'id, transactionId',
      checkIns: 'id, &localDate',
      reminders: 'id',
      openingCash: 'id',
      meta: 'key',
    });

    this.on('populate', () => {
      void this.meta.put({ key: 'schemaVersion', value: String(SCHEMA_VERSION) });
    });
  }
}
