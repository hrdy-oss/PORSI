import {
  CircleAlert,
  CircleCheck,
  Info,
  LockKeyhole,
  OctagonAlert,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAppData } from '@/app/providers/appDataContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Progress } from '@/components/ui/Progress';
import {
  getDashboardSummary,
  type BucketSummary,
  type DashboardSummary,
} from '@/features/dashboard/dashboardService';
import { BUDGET_STATUS_META } from '@/features/budget/budgetStatusMeta';
import { formatRupiah } from '@/lib/currency';
import { useDataVersion } from '@/lib/dataVersion';
import { cn } from '@/lib/cn';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const ALLOCATION_ROWS = [
  {
    name: 'Kebutuhan',
    percent: '50%',
    copy: 'Pengeluaran wajib seperti makan, transportasi, pendidikan, kesehatan, dan tagihan.',
    bar: 'bg-primary',
    width: '50%',
    tone: 'bg-primary-soft',
  },
  {
    name: 'Keinginan',
    percent: '30%',
    copy: 'Pengeluaran opsional seperti jajan, hiburan, hobi, dan belanja gaya hidup.',
    bar: 'bg-wants',
    width: '30%',
    tone: 'bg-wants-soft',
  },
  {
    name: 'Tabungan & dana darurat',
    percent: '20%',
    copy: 'Rencana tabungan dari setiap pemasukan. Baru dihitung sebagai tabungan setelah kamu sisihkan.',
    bar: 'bg-savings',
    width: '20%',
    tone: 'bg-savings-soft',
  },
] as const;

const STATUS_LEGEND = [
  { label: 'Terkendali', range: 'Di bawah 70% terpakai', tone: 'primary', icon: CircleCheck },
  { label: 'Perlu perhatian', range: '70–89% terpakai', tone: 'wants', icon: Info },
  { label: 'Hampir habis', range: '90–99% terpakai', tone: 'wants', icon: TriangleAlert },
  { label: 'Anggaran habis', range: 'Tepat 100% terpakai', tone: 'danger', icon: OctagonAlert },
  {
    label: 'Melebihi anggaran',
    range: 'Lebih dari 100% terpakai',
    tone: 'danger',
    icon: CircleAlert,
  },
] as const;

function BudgetSnapshotCard({
  name,
  share,
  bucket,
  hideAmounts,
}: {
  name: string;
  share: string;
  bucket: BucketSummary;
  hideAmounts: boolean;
}) {
  const meta = BUDGET_STATUS_META[bucket.status];
  const StatusIcon = meta.icon;
  const amount = (value: number) =>
    hideAmounts ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatRupiah(value);
  const progressText =
    bucket.utilization === null
      ? bucket.spent > 0
        ? 'Ada pengeluaran tanpa anggaran.'
        : 'Belum ada anggaran.'
      : `${Math.round(bucket.utilization)}% terpakai`;

  return (
    <Card padding="md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">{name}</h3>
          <p className="mt-0.5 text-xs text-ink-secondary-strong">Porsi tetap {share}</p>
        </div>
        <Badge tone={meta.tone} icon={<StatusIcon className="size-3.5" />}>
          {meta.label}
        </Badge>
      </div>
      <p
        className={cn(
          'mt-4 tabular-nums font-display text-2xl font-bold',
          bucket.remaining < 0 && 'text-danger-strong',
        )}
      >
        {amount(bucket.remaining)}
      </p>
      <p className="text-xs text-ink-secondary-strong">sisa anggaran</p>
      <Progress
        className="mt-4"
        label={`Pemakaian anggaran ${name}`}
        value={bucket.utilization}
        valueText={progressText}
      />
      <dl className="mt-4 flex flex-col gap-2 border-t border-divider pt-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-secondary-strong">Dialokasikan</dt>
          <dd className="tabular-nums font-medium">{amount(bucket.allocated)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-secondary-strong">Terpakai</dt>
          <dd className="tabular-nums font-medium">{amount(bucket.spent)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-ink-secondary-strong">{progressText}</p>
    </Card>
  );
}

function BudgetSnapshot({ summary }: { summary: DashboardSummary }) {
  const amount = (value: number) =>
    summary.hideAmounts ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatRupiah(value);
  return (
    <section className="mb-6" aria-labelledby="judul-ringkasan-anggaran">
      <div className="mb-4">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
          {summary.periodLabel}
        </p>
        <h2 id="judul-ringkasan-anggaran" className="mt-1 font-display text-xl font-bold text-ink">
          Pemakaian anggaran
        </h2>
        <p className="mt-1 text-sm text-ink-secondary-strong">
          Sisa anggaran belanja:{' '}
          <strong
            className={cn('tabular-nums', summary.remainingBudget < 0 && 'text-danger-strong')}
          >
            {amount(summary.remainingBudget)}
          </strong>
          . Ini metrik anggaran, bukan saldo kas.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BudgetSnapshotCard
          name="Kebutuhan"
          share="50%"
          bucket={summary.needs}
          hideAmounts={summary.hideAmounts}
        />
        <BudgetSnapshotCard
          name="Keinginan"
          share="30%"
          bucket={summary.wants}
          hideAmounts={summary.hideAmounts}
        />
        <Card padding="md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">
                Tabungan &amp; dana darurat
              </h3>
              <p className="mt-0.5 text-xs text-ink-secondary-strong">Porsi tetap 20%</p>
            </div>
            <Badge tone="savings">Rencana</Badge>
          </div>
          <p className="mt-4 tabular-nums font-display text-2xl font-bold text-savings-strong">
            {amount(summary.savings.allocated)}
          </p>
          <p className="text-xs text-ink-secondary-strong">rencana alokasi</p>
          <dl className="mt-4 flex flex-col gap-2 border-t border-divider pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-secondary-strong">Sudah disisihkan</dt>
              <dd className="tabular-nums font-medium text-savings-strong">
                {amount(summary.savings.confirmed)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-secondary-strong">Belum disisihkan</dt>
              <dd className="tabular-nums font-medium">{amount(summary.savings.pending)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-ink-secondary-strong">
            Rencana tidak dihitung sebagai tabungan nyata sebelum kamu menyisihkannya.
          </p>
          <Link
            to="/tabungan"
            className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-savings-strong focus-visible:outline-2 focus-visible:outline-primary"
          >
            Kelola target dan riwayat
          </Link>
        </Card>
      </div>
    </section>
  );
}

function BudgetSnapshotLoader() {
  const { settings, profile } = useAppData();
  const version = useDataVersion();
  const [result, setResult] = useState<{
    key: string;
    summary?: DashboardSummary;
    error?: string;
  } | null>(null);
  const key = `${version}:${profile?.mode ?? ''}:${settings?.periodType ?? ''}:${settings?.hideAmounts ?? false}`;

  useEffect(() => {
    let cancelled = false;
    getDashboardSummary()
      .then((summary) => {
        if (!cancelled) setResult({ key, summary });
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setResult({
            key,
            error: cause instanceof Error ? cause.message : 'Ringkasan gagal dimuat.',
          });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const current = result?.key === key ? result : null;
  if (!current)
    return (
      <Card className="mb-6" padding="md" role="status">
        Memuat anggaran.
      </Card>
    );
  if (current.error || !current.summary)
    return (
      <Card className="mb-6" padding="md" role="alert">
        {current.error ?? 'Ringkasan belum tersedia.'}
      </Card>
    );
  return <BudgetSnapshot summary={current.summary} />;
}

export function BudgetPage() {
  useDocumentTitle('Anggaran');
  const [searchParams] = useSearchParams();
  const showSavingsNotice = searchParams.get('aksi') === 'setor-tabungan';

  return (
    <>
      <PageHeader
        title="Anggaran"
        description="Setiap pemasukan dibagi dengan porsi tetap. Kamu tidak perlu mengatur persentasenya — cukup pantau seberapa banyak yang sudah terpakai."
      />

      {showSavingsNotice ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[var(--radius-button)] border border-savings/30 bg-savings-soft px-4 py-3 text-sm text-savings-strong"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <p>Catat setoran, kelola target, dan lihat saldo dana darurat di halaman tabungan.</p>
            <Link
              to="/tabungan?aksi=setor-tabungan"
              className="min-h-11 rounded-[var(--radius-button)] px-3 py-2 font-medium text-savings-strong focus-visible:outline-2 focus-visible:outline-primary"
            >
              Buka tabungan
            </Link>
          </div>
        </div>
      ) : null}

      <BudgetSnapshotLoader />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr] lg:gap-6">
        <Card padding="lg" aria-labelledby="judul-alokasi-tetap">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <h2 id="judul-alokasi-tetap" className="font-display text-xl font-bold text-ink">
                Alokasi tetap 50/30/20
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
                Berlaku untuk setiap pemasukan, tanpa pengaturan geser atau pemindahan anggaran.
              </p>
            </div>
            <Badge tone="primary" icon={<LockKeyhole className="size-3.5" />}>
              Tidak dapat diubah
            </Badge>
          </div>

          <ul className="mt-7 flex flex-col gap-6">
            {ALLOCATION_ROWS.map((row) => (
              <li key={row.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-ink">{row.name}</h3>
                  <p className="tabular-nums font-display text-2xl font-bold text-ink">
                    {row.percent}
                  </p>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-background">
                  <div className={`h-full rounded-full ${row.bar}`} style={{ width: row.width }} />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary-strong">
                  {row.copy}
                </p>
              </li>
            ))}
          </ul>

          <p className="mt-7 border-t border-divider pt-5 text-sm leading-relaxed text-ink-secondary-strong">
            Kalau kebutuhan wajibmu memang lebih dari 50%, itu wajar. Porsi tetap ini alat bantu
            belajar, bukan aturan yang boleh membuatmu melewatkan makanan, kesehatan, pendidikan,
            atau transportasi.
          </p>
        </Card>

        <Card padding="lg" aria-labelledby="judul-status-anggaran">
          <h2 id="judul-status-anggaran" className="font-display text-xl font-bold text-ink">
            Arti status anggaran
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
            Status selalu disertai ikon dan teks, bukan warna saja.
          </p>

          <ul className="mt-5 flex flex-col divide-y divide-divider">
            {STATUS_LEGEND.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className="flex flex-col items-start gap-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <Badge tone={item.tone} icon={<Icon className="size-3.5" />}>
                    {item.label}
                  </Badge>
                  <span className="text-left text-sm text-ink-secondary-strong sm:text-right">
                    {item.range}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="mt-4 text-xs leading-relaxed text-ink-secondary-strong">
            Anggaran yang belum terisi tetap ditampilkan apa adanya. Porsi tidak pernah menutupi
            pengeluaran berlebih dengan mengambil tabunganmu diam-diam.
          </p>
        </Card>
      </div>
    </>
  );
}
