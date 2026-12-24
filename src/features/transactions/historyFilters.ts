import type { TransactionView } from '@/features/transactions/transactionService';
import type { AllocationBucket } from '@/types/domain';

export type HistoryTypeFilter = 'all' | 'income' | 'expense';

export interface HistoryFilters {
  /** Case-insensitive match against the transaction description. */
  search: string;
  type: HistoryTypeFilter;
  allocation: 'all' | AllocationBucket;
  /** Category id, or "all". Only applies to expenses. */
  categoryId: string;
  /** Inclusive local date key bounds (YYYY-MM-DD); empty string means unbounded. */
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_HISTORY_FILTERS: HistoryFilters = {
  search: '',
  type: 'all',
  allocation: 'all',
  categoryId: 'all',
  dateFrom: '',
  dateTo: '',
};

export function hasActiveHistoryFilters(filters: HistoryFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.type !== 'all' ||
    filters.allocation !== 'all' ||
    filters.categoryId !== 'all' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== ''
  );
}

/** Pure filtering over already-sorted history views; preserves the incoming order. */
export function filterTransactions(
  items: readonly TransactionView[],
  filters: HistoryFilters,
): TransactionView[] {
  const query = filters.search.trim().toLowerCase();
  const from = filters.dateFrom;
  const to = filters.dateTo;

  return items.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query)) return false;
    if (filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.allocation !== 'all') {
      if (item.type !== 'expense' || item.allocation !== filters.allocation) return false;
    }
    if (filters.categoryId !== 'all' && item.categoryId !== filters.categoryId) return false;
    if (from && item.localDate < from) return false;
    if (to && item.localDate > to) return false;
    return true;
  });
}

export interface TransactionDateGroup {
  dateKey: string;
  items: TransactionView[];
}

/**
 * Groups a newest-first list by local date. The caller sorts first; this keeps
 * the incoming order and only joins adjacent items with the same local date.
 */
export function groupTransactionsByDate(items: readonly TransactionView[]): TransactionDateGroup[] {
  const groups: TransactionDateGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.dateKey === item.localDate) {
      last.items.push(item);
    } else {
      groups.push({ dateKey: item.localDate, items: [item] });
    }
  }
  return groups;
}
