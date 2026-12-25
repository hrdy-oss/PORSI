import { getDb } from '@/db/database';
import type { EmergencyWithdrawal, SavingsDeposit } from '@/types/domain';

export async function listSavingsDeposits(): Promise<SavingsDeposit[]> {
  return (await getDb().deposits.toArray()).sort((a, b) =>
    b.depositedAt.localeCompare(a.depositedAt),
  );
}

export async function listEmergencyWithdrawals(): Promise<EmergencyWithdrawal[]> {
  return (await getDb().emergencyWithdrawals.toArray()).sort((a, b) =>
    b.withdrawnAt.localeCompare(a.withdrawnAt),
  );
}
