import { describe, expect, it } from 'vitest';
import {
  EMPTY_HISTORY_FILTERS,
  filterTransactions,
  groupTransactionsByDate,
  hasActiveHistoryFilters,
  type HistoryFilters,
} from '@/features/transactions/historyFilters';
import type { TransactionView } from '@/features/transactions/transactionService';

function view(overrides: Partial<TransactionView> & Pick<TransactionView, 'id'>): TransactionView {
  return {
    type: 'expense',
    amount: 10_000,
    title: 'Transaksi',
    occurredAt: '2026-12-24T05:00:00.000Z',
    localDate: '2026-12-24',
    allocation: 'needs',
    categoryId: 'cat:student:needs:makan-sekolah',
    categoryName: 'Makan sekolah',
    ...overrides,
  };
}

const ITEMS: TransactionView[] = [
  view({ id: '1', title: 'Makan siang sekolah', localDate: '2026-12-24' }),
  view({
    id: '2',
    title: 'Nonton bioskop',
    localDate: '2026-12-24',
    allocation: 'wants',
    categoryId: 'cat:student:wants:hiburan',
    categoryName: 'Hiburan',
  }),
  view({
    id: '3',
    title: 'Uang saku Desember',
    localDate: '2026-12-23',
    type: 'income',
    allocation: undefined,
    categoryId: undefined,
    categoryName: undefined,
    incomeSourceId: 'src:student:uang-saku-bulanan',
    sourceName: 'Uang saku bulanan',
  }),
  view({
    id: '4',
    title: 'Ongkos',
    localDate: '2026-12-20',
    categoryId: 'cat:student:needs:transportasi',
  }),
];

function withFilters(overrides: Partial<HistoryFilters>): HistoryFilters {
  return { ...EMPTY_HISTORY_FILTERS, ...overrides };
}

describe('history filters', () => {
  it('detects whether any filter is active', () => {
    expect(hasActiveHistoryFilters(EMPTY_HISTORY_FILTERS)).toBe(false);
    expect(hasActiveHistoryFilters(withFilters({ search: '   ' }))).toBe(false);
    expect(hasActiveHistoryFilters(withFilters({ search: 'makan' }))).toBe(true);
    expect(hasActiveHistoryFilters(withFilters({ type: 'expense' }))).toBe(true);
    expect(hasActiveHistoryFilters(withFilters({ allocation: 'wants' }))).toBe(true);
    expect(hasActiveHistoryFilters(withFilters({ categoryId: 'cat:x' }))).toBe(true);
    expect(hasActiveHistoryFilters(withFilters({ dateFrom: '2026-12-01' }))).toBe(true);
    expect(hasActiveHistoryFilters(withFilters({ dateTo: '2026-12-31' }))).toBe(true);
  });

  it('filters by search text case-insensitively and keeps order', () => {
    expect(filterTransactions(ITEMS, withFilters({ search: 'MAKAN' })).map((i) => i.id)).toEqual([
      '1',
    ]);
    expect(
      filterTransactions(ITEMS, withFilters({ search: '  nonton ' })).map((i) => i.id),
    ).toEqual(['2']);
  });

  it('filters by type and allocation (allocation only applies to expenses)', () => {
    expect(filterTransactions(ITEMS, withFilters({ type: 'income' })).map((i) => i.id)).toEqual([
      '3',
    ]);
    expect(filterTransactions(ITEMS, withFilters({ type: 'expense' })).map((i) => i.id)).toEqual([
      '1',
      '2',
      '4',
    ]);
    expect(
      filterTransactions(ITEMS, withFilters({ allocation: 'wants' })).map((i) => i.id),
    ).toEqual(['2']);
    expect(
      filterTransactions(ITEMS, withFilters({ allocation: 'needs' })).map((i) => i.id),
    ).toEqual(['1', '4']);
  });

  it('filters by category and inclusive local date range', () => {
    expect(
      filterTransactions(ITEMS, withFilters({ categoryId: 'cat:student:needs:transportasi' })).map(
        (i) => i.id,
      ),
    ).toEqual(['4']);
    expect(
      filterTransactions(ITEMS, withFilters({ dateFrom: '2026-12-23', dateTo: '2026-12-24' })).map(
        (i) => i.id,
      ),
    ).toEqual(['1', '2', '3']);
    expect(
      filterTransactions(ITEMS, withFilters({ dateFrom: '2026-12-24' })).map((i) => i.id),
    ).toEqual(['1', '2']);
    expect(
      filterTransactions(ITEMS, withFilters({ dateTo: '2026-12-20' })).map((i) => i.id),
    ).toEqual(['4']);
  });

  it('combines filters with AND semantics', () => {
    const result = filterTransactions(
      ITEMS,
      withFilters({
        type: 'expense',
        allocation: 'needs',
        dateFrom: '2026-12-21',
        dateTo: '2026-12-31',
      }),
    );
    expect(result.map((i) => i.id)).toEqual(['1']);
  });

  it('groups adjacent items by local date without reordering', () => {
    expect(groupTransactionsByDate(ITEMS)).toEqual([
      { dateKey: '2026-12-24', items: [ITEMS[0], ITEMS[1]] },
      { dateKey: '2026-12-23', items: [ITEMS[2]] },
      { dateKey: '2026-12-20', items: [ITEMS[3]] },
    ]);
    expect(groupTransactionsByDate([])).toEqual([]);
  });
});
