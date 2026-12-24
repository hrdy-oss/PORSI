import type { AllocationBucket, TransactionType } from '@/types/domain';

export const BUCKET_LABEL: Record<AllocationBucket, string> = {
  needs: 'Kebutuhan',
  wants: 'Keinginan',
};

export const TRANSACTION_TYPE_LABEL: Record<TransactionType, string> = {
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  savings_deposit: 'Setoran tabungan',
  emergency_withdrawal: 'Penarikan dana darurat',
};
