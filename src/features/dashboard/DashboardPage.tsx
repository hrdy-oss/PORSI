import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  LockKeyhole,
  PiggyBank,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { useShell } from '@/components/navigation/shellContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Progress, type ProgressTone } from '@/components/ui/Progress';
import { useAppData } from '@/app/providers/appDataContext';
import type { BudgetStatus } from '@/engines/budget/budget';
import { BUDGET_STATUS_META, MODE_LABEL } from '@/features/budget/budgetStatusMeta';
import {
  getDashboardSummary,
  type BucketSummary,
  type DashboardSummary,
  type RecentTransactionView,
} from '@/features/dashboard/dashboardService';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { cn } from '@/lib/cn';
import { formatRupiah } from '@/lib/currency';
import { useDataVersion } from '@/lib/dataVersion';
import { formatRelativeDateKey, toLocalDateKey } from '@/lib/dates';
import type { FinancialMode } from '@/types/domain';

const EMPTY_BUCKETS = [
  {
    name: 'Kebutuhan',
    share: '50%',
    copy: 'Makan, transportasi, pendidikan, kesehatan, dan hal wajib lain.',
    bar: 'bg-primary',
    width: '50%',
  },
  {
    name: 'Keinginan',
    share: '30%',
    copy: 'Jajan, nongkrong, game, hobi, dan pengeluaran opsional.',
    bar: 'bg-wants',
    width: '30%',
  },
  {
    name: 'Tabungan',
    share: '20%',
    copy: 'Rencana tabungan yang baru dianggap nyata setelah kamu sisihkan.',
    bar: 'bg-savings',
    width: '20%',
  },
] as const;

function progressToneForStatus(
  status: BudgetStatus,
  base: Extract<ProgressTone, 'primary' | 'wants'>,
): ProgressTone {
  if (status === 'overspent' || status === 'exhausted') return 'danger';
  if (status === 'attention' || status === 'near_limit') return 'wants';
  return base;
}

function displayAmount(amount: number, hidden: boolean): string {
  return hidden ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatRupiah(amount);
}

function bucketDescription(bucket: BucketSummary): string {
  if (bucket.utilization === null) {
    return bucket.spent > 0
      ? 'Ada pengeluaran tanpa anggaran untuk amplop ini.'
      : 'Belum ada anggaran. Catat pemasukan agar amplop ini terisi.';
  }
  return `${Math.round(bucket.utilization)}% terpakai`;
}

function BucketCard({
  name,
  share,
  baseTone,
  dotClass,
  bucket,
  hideAmounts,
}: {
  name: string;
  share: string;
  baseTone: Extract<ProgressTone, 'primary' | 'wants'>;
  dotClass: string;
  bucket: BucketSummary;
  hideAmounts: boolean;
}) {
  const meta = BUDGET_STATUS_META[bucket.status];
  const StatusIcon = meta.icon;

  return (
    <Card padding="md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', dotClass)} />
            <h3 className="font-display text-lg font-semibold text-ink">{name}</h3>
          </div>
          <p className="mt-0.5 text-xs text-ink-secondary-strong">Porsi tetap {share}</p>
        </div>
        <Badge tone={meta.tone} icon={<StatusIcon className="size-3.5" />}>
          {meta.label}
        </Badge>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <p className="tabular-nums font-display text-2xl font-bold leading-none text-ink">
          {displayAmount(bucket.allocated, hideAmounts)}
        </p>
        <p className="text-xs text-ink-secondary-strong">anggaran</p>
      </div>

      <Progress
        className="mt-4"
        label={`Pemakaian anggaran ${name}`}
        value={bucket.utilization}
        valueText={bucketDescription(bucket)}
        tone={progressToneForStatus(bucket.status, baseTone)}
      />
      <p className="mt-2 text-sm text-ink-secondary-strong">{bucketDescription(bucket)}</p>

      <dl className="mt-4 flex flex-col gap-2 border-t border-divider pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-secondary-strong">Terpakai</dt>
          <dd className="tabular-nums font-medium text-ink">
            {displayAmount(bucket.spent, hideAmounts)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-secondary-strong">Sisa</dt>
          <dd
            className={cn(
              'tabular-nums font-medium',
              bucket.remaining < 0 ? 'text-danger-strong' : 'text-ink',
            )}
          >
            {displayAmount(bucket.remaining, hideAmounts)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function SavingsCard({ summary, onDeposit }: { summary: DashboardSummary; onDeposit: () => void }) {
  const { savings } = summary;
  return (
    <Card padding="md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-savings" />
            <h3 className="font-display text-lg font-semibold text-ink">
              Tabungan &amp; dana darurat
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-ink-secondary-strong">Porsi tetap 20%</p>
        </div>
        <Badge tone="savings">Rencana 20%</Badge>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <p className="tabular-nums font-display text-2xl font-bold leading-none text-savings-strong">
          {displayAmount(savings.allocated, summary.hideAmounts)}
        </p>
        <p className="text-xs text-ink-secondary-strong">rencana tabungan</p>
      </div>

      <dl className="mt-4 flex flex-col gap-2 border-t border-divider pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-secondary-strong">Sudah disisihkan</dt>
          <dd className="tabular-nums font-medium text-savings-strong">
            {displayAmount(savings.confirmed, summary.hideAmounts)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-secondary-strong">Belum disisihkan</dt>
          <dd className="tabular-nums font-medium text-ink">
            {displayAmount(savings.pending, summary.hideAmounts)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary-strong">
        Hanya dana yang sudah kamu sisihkan yang dihitung sebagai tabungan nyata. Rencana tabungan
        tidak dipakai menutup pengeluaran berlebih.
      </p>

      <Link
        to="/tabungan"
        className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-savings-strong focus-visible:outline-2 focus-visible:outline-primary"
      >
        Lihat target dan riwayat tabungan
      </Link>
      <Button
        variant="secondary"
        size="sm"
        fullWidth
        className="mt-4"
        onClick={onDeposit}
        iconLeft={<PiggyBank aria-hidden="true" className="size-4" />}
      >
        Setor tabungan
      </Button>
    </Card>
  );
}

function RecentTransactions({
  items,
  hideAmounts,
}: {
  items: RecentTransactionView[];
  hideAmounts: boolean;
}) {
  return (
    <Card padding="none" className="mt-5 overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b border-divider px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Transaksi terbaru</h2>
          <p className="mt-0.5 text-sm text-ink-secondary-strong">
            Catatan yang tersimpan di periode ini.
          </p>
        </div>
        <Link
          to="/transaksi"
          className="-my-2 inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-button)] px-3 text-sm font-medium text-primary-strong transition-colors duration-150 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Lihat semua
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-secondary-strong sm:px-6">
          Belum ada transaksi pada periode ini.
        </p>
      ) : (
        <ul className="divide-y divide-divider">
          {items.map((item) => {
            const isIncome = item.type === 'income';
            const isExpense = item.type === 'expense';
            const isSavingsDeposit = item.type === 'savings_deposit';
            const isEmergencyWithdrawal = item.type === 'emergency_withdrawal';
            return (
              <li
                key={item.id}
                className="flex items-start gap-3.5 px-5 py-4 sm:items-center sm:px-6"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-[12px]',
                    isIncome
                      ? 'bg-primary-soft text-primary-strong'
                      : isSavingsDeposit
                        ? 'bg-savings-soft text-savings-strong'
                        : 'bg-wants-soft text-wants-strong',
                  )}
                >
                  {isIncome || isSavingsDeposit ? (
                    <ArrowDownLeft className="size-5" />
                  ) : (
                    <ArrowUpRight className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium leading-snug text-ink">{item.title}</p>
                  <p className="mt-0.5 break-words text-sm leading-snug text-ink-secondary-strong">
                    {[
                      item.subtitle,
                      formatRelativeDateKey(toLocalDateKey(new Date(item.occurredAt))),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <p
                  className={cn(
                    'tabular-nums shrink-0 whitespace-nowrap text-right font-display text-base font-bold',
                    isIncome
                      ? 'text-primary-strong'
                      : isSavingsDeposit
                        ? 'text-savings-strong'
                        : 'text-ink',
                  )}
                >
                  {isIncome || isSavingsDeposit
                    ? '+'
                    : isExpense || isEmergencyWithdrawal
                      ? '-'
                      : ''}
                  {displayAmount(item.amount, hideAmounts)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function EmptyDashboard({
  mode,
  periodLabel,
  onOpenQuickAdd,
}: {
  mode: FinancialMode;
  periodLabel: string;
  onOpenQuickAdd: ReturnType<typeof useShell>['openQuickAdd'];
}) {
  return (
    <>
      <PageHeader
        eyebrow={`${periodLabel} · ${MODE_LABEL[mode]}`}
        title={
          mode === 'student'
            ? 'Uang sakumu, dibagi dengan porsi yang jelas.'
            : 'Pendapatanmu, dibagi dengan porsi yang jelas.'
        }
        description="Setiap pemasukan otomatis dibagi 50% kebutuhan, 30% keinginan, 20% tabungan."
      />

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
        <Card padding="lg" className="flex flex-col">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
            Mulai dari sini
          </p>
          <h2 className="mt-2 font-display text-xl font-bold text-ink sm:text-2xl">
            Belum ada catatan keuangan.
          </h2>
          <p className="mt-2 max-w-[46ch] text-[0.9375rem] leading-relaxed text-ink-secondary-strong">
            Catat pemasukan pertamamu, nanti langsung dipecah ke tiga amplop.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:gap-3">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => onOpenQuickAdd('pemasukan')}
              iconLeft={<Plus aria-hidden="true" className="size-4.5" />}
            >
              Catat pemasukan pertama
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => onOpenQuickAdd('pengeluaran')}
              iconRight={<ArrowUpRight aria-hidden="true" className="size-4.5" />}
            >
              Catat pengeluaran
            </Button>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-divider pt-5 text-sm sm:mt-auto sm:pt-6">
            <div>
              <p className="font-display text-base font-bold text-ink sm:text-lg">Offline</p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary-strong sm:text-xs">
                Tercatat tanpa internet
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-ink sm:text-lg">Privat</p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary-strong sm:text-xs">
                Tersimpan di perangkatmu
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-ink sm:text-lg">Tetap</p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary-strong sm:text-xs">
                Porsi 50/30/20 terkunci
              </p>
            </div>
          </div>
        </Card>

        <Card padding="lg" aria-labelledby="judul-porsi-tetap">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="judul-porsi-tetap" className="font-display text-xl font-bold text-ink">
                Tiga amplop, satu aturan
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
                Pembagian tetap untuk setiap pemasukan yang kamu catat.
              </p>
            </div>
            <Badge tone="primary" icon={<LockKeyhole className="size-3.5" />}>
              Tetap
            </Badge>
          </div>

          <ul className="mt-6 flex flex-col gap-5">
            {EMPTY_BUCKETS.map((bucket) => (
              <li key={bucket.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-ink">{bucket.name}</p>
                  <p className="tabular-nums font-display text-lg font-bold text-ink">
                    {bucket.share}
                  </p>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-background">
                  <div
                    className={`h-full rounded-full ${bucket.bar}`}
                    style={{ width: bucket.width }}
                  />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary-strong">
                  {bucket.copy}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function SummaryDashboard({
  summary,
  onOpenQuickAdd,
}: {
  summary: DashboardSummary;
  onOpenQuickAdd: ReturnType<typeof useShell>['openQuickAdd'];
}) {
  const { mode } = summary;
  const statusMeta = BUDGET_STATUS_META[summary.combinedStatus];
  const StatusIcon = statusMeta.icon;
  const incomeLabel = mode === 'student' ? 'Total uang masuk' : 'Pendapatan periode ini';

  return (
    <>
      <PageHeader
        eyebrow={`${summary.periodLabel} · ${MODE_LABEL[mode]}`}
        title={mode === 'student' ? 'Ringkasan uang sakumu' : 'Ringkasan keuangan periode ini'}
        description={
          mode === 'student'
            ? 'Semua angka dihitung dari pemasukan dan pengeluaran yang sudah kamu catat. Tidak ada saldo palsu.'
            : 'Semua angka dihitung dari pemasukan dan pengeluaran yang sudah kamu catat di periode ini.'
        }
      />

      <Card padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
              Sisa anggaran belanja
            </p>
            <p
              className={cn(
                'tabular-nums mt-2 break-words font-display text-[2.125rem] font-bold leading-none sm:text-5xl',
                summary.remainingBudget < 0 ? 'text-danger-strong' : 'text-ink',
              )}
            >
              {displayAmount(summary.remainingBudget, summary.hideAmounts)}
            </p>
          </div>
          <Badge tone={statusMeta.tone} icon={<StatusIcon className="size-3.5" />}>
            {statusMeta.label}
          </Badge>
        </div>

        <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-ink-secondary-strong">
          Dihitung dari anggaran kebutuhan dan keinginan dikurangi pengeluaran di kedua amplop
          tersebut. Ini metrik anggaran, bukan saldo kas atau rekening yang terverifikasi.
        </p>

        {summary.remainingBudget < 0 ? (
          <p className="mt-4 flex items-start gap-2 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger-strong">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              Pengeluaran melebihi anggaran sebesar{' '}
              {displayAmount(Math.abs(summary.remainingBudget), summary.hideAmounts)}. Tabungan
              tidak diambil otomatis untuk menutupnya.
            </span>
          </p>
        ) : null}

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-divider pt-5 min-[420px]:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-secondary-strong">{incomeLabel}</dt>
            <dd className="tabular-nums mt-1 font-display text-xl font-bold text-ink">
              {displayAmount(summary.incomeTotal, summary.hideAmounts)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary-strong">Pengeluaran</dt>
            <dd className="tabular-nums mt-1 font-display text-xl font-bold text-ink">
              {displayAmount(summary.expenseTotal, summary.hideAmounts)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary-strong">Rencana tabungan</dt>
            <dd className="tabular-nums mt-1 font-display text-xl font-bold text-savings-strong">
              {displayAmount(summary.savings.allocated, summary.hideAmounts)}
            </dd>
          </div>
        </dl>

        {summary.openingCashTotal > 0 ? (
          <p className="mt-5 border-t border-divider pt-4 text-sm text-ink-secondary-strong">
            Saldo kas awal yang tercatat:{' '}
            <span className="tabular-nums font-medium text-ink">
              {displayAmount(summary.openingCashTotal, summary.hideAmounts)}
            </span>
            . Disimpan terpisah dan tidak memengaruhi anggaran 50/30/20.
          </p>
        ) : null}
      </Card>

      <section className="mt-8" aria-labelledby="judul-amplop-periode">
        <h2 id="judul-amplop-periode" className="font-display text-xl font-bold text-ink">
          Anggaran per amplop
        </h2>
        <p className="mt-1 text-sm text-ink-secondary-strong">
          Persentase terkunci 50/30/20. Status mengikuti pemakaian anggaran tiap amplop.
        </p>

        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <BucketCard
            name="Kebutuhan"
            share="50%"
            baseTone="primary"
            dotClass="bg-primary"
            bucket={summary.needs}
            hideAmounts={summary.hideAmounts}
          />
          <BucketCard
            name="Keinginan"
            share="30%"
            baseTone="wants"
            dotClass="bg-wants"
            bucket={summary.wants}
            hideAmounts={summary.hideAmounts}
          />
          <SavingsCard summary={summary} onDeposit={() => onOpenQuickAdd('setor-tabungan')} />
        </div>
      </section>

      <RecentTransactions items={summary.recent} hideAmounts={summary.hideAmounts} />
    </>
  );
}

export function DashboardPage() {
  useDocumentTitle('Beranda');
  const { openQuickAdd } = useShell();
  const { profile, settings } = useAppData();
  const dataVersion = useDataVersion();

  const [retryKey, setRetryKey] = useState(0);
  const queryKey = `${retryKey}:${dataVersion}:${profile?.mode ?? ''}:${settings?.periodType ?? ''}:${settings?.hideAmounts ?? false}`;
  const [result, setResult] = useState<{
    key: string;
    summary?: DashboardSummary;
    error?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDashboardSummary()
      .then((summary) => {
        if (cancelled) return;
        setResult({ key: queryKey, summary });
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setResult({
          key: queryKey,
          error: cause instanceof Error ? cause.message : 'Ringkasan gagal dimuat.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [queryKey]);

  // A result for an older query (previous mode, period, or retry) counts as loading.
  const current = result?.key === queryKey ? result : null;
  const summary = current?.summary ?? null;
  const error = current?.error ?? null;
  const state: 'loading' | 'ready' | 'error' = !current ? 'loading' : error ? 'error' : 'ready';

  if (state === 'loading') {
    return (
      <>
        <PageHeader title={profile?.mode === 'student' ? 'Beranda pelajar' : 'Beranda'} />
        <Card padding="lg" role="status" aria-live="polite">
          <p className="text-sm text-ink-secondary-strong">Memuat ringkasan dari perangkatmu…</p>
          <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
            <div className="h-4 w-1/3 rounded-full bg-background" />
            <div className="h-10 w-2/3 rounded-full bg-background" />
            <div className="h-3 w-1/2 rounded-full bg-background" />
          </div>
        </Card>
      </>
    );
  }

  if (state === 'error' || !summary) {
    return (
      <>
        <PageHeader title="Beranda" />
        <Card padding="lg" role="alert">
          <p className="font-display text-base font-bold text-ink sm:text-lg">
            Ringkasan belum bisa dimuat
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary-strong">
            {error ?? 'Terjadi kesalahan saat membaca catatan di perangkat ini.'}
          </p>
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => setRetryKey((key) => key + 1)}
            iconLeft={<RefreshCw aria-hidden="true" className="size-4" />}
          >
            Coba lagi
          </Button>
        </Card>
      </>
    );
  }

  if (summary.transactionCount === 0) {
    return (
      <EmptyDashboard
        mode={summary.mode}
        periodLabel={summary.periodLabel}
        onOpenQuickAdd={openQuickAdd}
      />
    );
  }

  return <SummaryDashboard summary={summary} onOpenQuickAdd={openQuickAdd} />;
}
