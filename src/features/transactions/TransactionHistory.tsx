import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ReceiptText,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  EMPTY_HISTORY_FILTERS,
  filterTransactions,
  groupTransactionsByDate,
  hasActiveHistoryFilters,
  type HistoryFilters,
  type HistoryTypeFilter,
} from '@/features/transactions/historyFilters';
import { BUCKET_LABEL, TRANSACTION_TYPE_LABEL } from '@/features/transactions/labels';
import {
  listTransactionHistory,
  type TransactionView,
} from '@/features/transactions/transactionService';
import { cn } from '@/lib/cn';
import { formatRupiah } from '@/lib/currency';
import { useDataVersion } from '@/lib/dataVersion';
import { formatRelativeDateKey } from '@/lib/dates';

const PAGE_SIZE = 30;
const EMPTY_ITEMS: TransactionView[] = [];

export interface TransactionHistoryProps {
  onOpenDetail: (id: string) => void;
  onCreate: (type: 'income' | 'expense') => void;
}

function TransactionRow({ item, onOpen }: { item: TransactionView; onOpen: () => void }) {
  const isIncome = item.type === 'income';
  const isExpense = item.type === 'expense';
  const isSavingsDeposit = item.type === 'savings_deposit';
  const isEmergencyWithdrawal = item.type === 'emergency_withdrawal';
  const isPositive = isIncome || isSavingsDeposit;
  const subtitle = isIncome
    ? (item.sourceName ?? 'Pemasukan')
    : isExpense
      ? [
          item.allocation ? BUCKET_LABEL[item.allocation] : null,
          item.categoryName ?? 'Tanpa kategori',
        ]
          .filter(Boolean)
          .join(' · ')
      : TRANSACTION_TYPE_LABEL[item.type];

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[64px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-5"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-[12px]',
            isIncome
              ? 'bg-primary-soft text-primary-strong'
              : isSavingsDeposit
                ? 'bg-savings-soft text-savings-strong'
                : item.allocation === 'wants'
                  ? 'bg-wants-soft text-wants-strong'
                  : 'border border-divider bg-background text-ink-secondary-strong',
          )}
        >
          {isPositive ? <ArrowDownLeft className="size-5" /> : <ArrowUpRight className="size-5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium leading-snug text-ink">{item.title}</span>
          <span className="mt-0.5 block break-words text-sm leading-snug text-ink-secondary-strong">
            {subtitle}
          </span>
        </span>
        <span
          className={cn(
            'tabular-nums shrink-0 whitespace-nowrap text-right font-display text-base font-bold',
            isIncome
              ? 'text-primary-strong'
              : isSavingsDeposit
                ? 'text-savings-strong'
                : 'text-ink',
          )}
        >
          {isPositive ? '+' : isExpense || isEmergencyWithdrawal ? '\u2212' : ''}
          {formatRupiah(item.amount)}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="hidden size-4 shrink-0 text-ink-secondary-strong sm:block"
        />
      </button>
    </li>
  );
}

/**
 * Searchable, filterable transaction history grouped by local date.
 * Filters stay local and pure; the list reloads whenever dataVersion changes
 * (save, edit, delete, or Undo restored a transaction).
 */
export function TransactionHistory({ onOpenDetail, onCreate }: TransactionHistoryProps) {
  const dataVersion = useDataVersion();
  const [retryKey, setRetryKey] = useState(0);
  const [filters, setFilters] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const queryKey = `${dataVersion}:${retryKey}`;
  const [result, setResult] = useState<{
    key: string;
    items?: TransactionView[];
    error?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listTransactionHistory()
      .then((items) => {
        if (cancelled) return;
        setResult({ key: queryKey, items });
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setResult({
          key: queryKey,
          error: cause instanceof Error ? cause.message : 'Riwayat transaksi gagal dimuat.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [queryKey]);

  const current = result?.key === queryKey ? result : null;
  const allItems = current?.items ?? EMPTY_ITEMS;
  const error = current?.error ?? null;

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allItems) {
      if (item.type === 'expense' && item.categoryId && item.categoryName) {
        map.set(item.categoryId, item.categoryName);
      }
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [allItems]);

  // A category filter that no longer exists (e.g. after deleting its last transaction)
  // falls back to "Semua kategori" instead of showing a stuck blank select.
  const effectiveFilters = useMemo<HistoryFilters>(() => {
    if (filters.categoryId === 'all') return filters;
    return categoryOptions.some((category) => category.id === filters.categoryId)
      ? filters
      : { ...filters, categoryId: 'all' };
  }, [filters, categoryOptions]);

  const filtered = useMemo(
    () => filterTransactions(allItems, effectiveFilters),
    [allItems, effectiveFilters],
  );
  const groups = groupTransactionsByDate(filtered.slice(0, visibleCount));
  const hasActiveFilters = hasActiveHistoryFilters(effectiveFilters);

  function updateFilters(patch: Partial<HistoryFilters>) {
    setFilters({ ...effectiveFilters, ...patch });
    setVisibleCount(PAGE_SIZE);
  }

  function resetFilters() {
    setFilters(EMPTY_HISTORY_FILTERS);
    setVisibleCount(PAGE_SIZE);
  }

  function handleTypeChange(next: HistoryTypeFilter) {
    updateFilters(
      next === 'income' ? { type: next, allocation: 'all', categoryId: 'all' } : { type: next },
    );
  }

  function handleAllocationChange(next: HistoryFilters['allocation']) {
    const selected = allItems.find((item) => item.categoryId === effectiveFilters.categoryId);
    const categoryStillValid = next === 'all' || !selected || selected.allocation === next;
    updateFilters({ allocation: next, ...(categoryStillValid ? {} : { categoryId: 'all' }) });
  }

  if (!current) {
    return (
      <Card padding="lg" aria-busy="true">
        <p className="text-sm text-ink-secondary-strong">Memuat riwayat transaksi…</p>
        <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
          <div className="h-12 w-full rounded-[var(--radius-input)] bg-background" />
          <div className="h-16 w-full rounded-[var(--radius-input)] bg-background" />
          <div className="h-16 w-full rounded-[var(--radius-input)] bg-background" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card padding="lg" role="alert">
        <p className="font-display text-lg font-bold text-ink">
          Riwayat transaksi belum bisa dimuat
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary-strong">{error}</p>
        <Button
          className="mt-4"
          variant="secondary"
          onClick={() => setRetryKey((key) => key + 1)}
          iconLeft={<RefreshCw aria-hidden="true" className="size-4" />}
        >
          Coba lagi
        </Button>
      </Card>
    );
  }

  if (allItems.length === 0) {
    return (
      <Card padding="lg" className="flex flex-col items-start">
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-[14px] bg-primary-soft text-primary-strong"
        >
          <ReceiptText className="size-5.5" />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold text-ink">Belum ada transaksi</h2>
        <p className="mt-1.5 max-w-[52ch] text-[0.9375rem] leading-relaxed text-ink-secondary-strong">
          Mulai dari pemasukan pertama atau langsung catat pengeluaran hari ini. Setiap catatan
          wajib punya keterangan agar kamu tahu ke mana uangnya pergi.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            onClick={() => onCreate('income')}
            iconLeft={<ArrowDownLeft aria-hidden="true" className="size-4.5" />}
          >
            Tambah pemasukan
          </Button>
          <Button
            variant="secondary"
            onClick={() => onCreate('expense')}
            iconLeft={<ArrowUpRight aria-hidden="true" className="size-4.5" />}
          >
            Catat pengeluaran
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card padding="md" className="mb-6">
        <div className="flex flex-col gap-4">
          <Input
            label="Cari transaksi"
            type="search"
            placeholder="Cari keterangan transaksi…"
            value={filters.search}
            onChange={(event) => updateFilters({ search: event.target.value })}
            leading={<Search aria-hidden="true" className="size-4" />}
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Jenis transaksi"
              value={effectiveFilters.type}
              onChange={(event) => handleTypeChange(event.target.value as HistoryTypeFilter)}
            >
              <option value="all">Semua jenis</option>
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
            </Select>

            <Select
              label="Amplop pengeluaran"
              value={effectiveFilters.allocation}
              onChange={(event) =>
                handleAllocationChange(event.target.value as HistoryFilters['allocation'])
              }
            >
              <option value="all">Semua amplop</option>
              <option value="needs">Kebutuhan</option>
              <option value="wants">Keinginan</option>
            </Select>

            <Select
              label="Kategori pengeluaran"
              value={effectiveFilters.categoryId}
              onChange={(event) => updateFilters({ categoryId: event.target.value })}
            >
              <option value="all">Semua kategori</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>

            <Input
              label="Dari tanggal"
              type="date"
              value={filters.dateFrom}
              onChange={(event) => updateFilters({ dateFrom: event.target.value })}
            />
            <Input
              label="Sampai tanggal"
              type="date"
              value={filters.dateTo}
              onChange={(event) => updateFilters({ dateTo: event.target.value })}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-4">
            <p className="text-sm text-ink-secondary-strong" aria-live="polite">
              {hasActiveFilters
                ? `Menampilkan ${filtered.length} dari ${allItems.length} transaksi`
                : `${allItems.length} transaksi tercatat`}
            </p>
            {hasActiveFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                iconLeft={<X aria-hidden="true" className="size-4" />}
              >
                Hapus filter
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card padding="lg" className="flex flex-col items-start">
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-[14px] bg-wants-soft text-wants-strong"
          >
            <Search className="size-5.5" />
          </span>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">
            Tidak ada transaksi yang cocok
          </h2>
          <p className="mt-1.5 max-w-[52ch] text-[0.9375rem] leading-relaxed text-ink-secondary-strong">
            Coba ubah kata kunci atau hapus filter untuk melihat catatan lainnya.
          </p>
          <Button
            variant="secondary"
            className="mt-5"
            onClick={resetFilters}
            iconLeft={<X aria-hidden="true" className="size-4" />}
          >
            Tampilkan semua transaksi
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-6">
            {groups.map((group) => {
              const headingId = `tanggal-${group.dateKey}`;
              return (
                <section key={group.dateKey} aria-labelledby={headingId}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                    <h2 id={headingId} className="font-display text-base font-bold text-ink">
                      {formatRelativeDateKey(group.dateKey)}
                    </h2>
                    <p className="text-xs text-ink-secondary-strong">
                      {group.items.length} transaksi
                    </p>
                  </div>
                  <Card padding="none" className="overflow-hidden">
                    <ul className="divide-y divide-divider">
                      {group.items.map((item) => (
                        <TransactionRow
                          key={item.id}
                          item={item}
                          onOpen={() => onOpenDetail(item.id)}
                        />
                      ))}
                    </ul>
                  </Card>
                </section>
              );
            })}
          </div>

          {filtered.length > visibleCount ? (
            <div className="mt-6 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Tampilkan lebih banyak ({filtered.length - visibleCount} lagi)
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
