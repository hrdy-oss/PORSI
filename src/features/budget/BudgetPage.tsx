import {
  CircleAlert,
  CircleCheck,
  Info,
  LockKeyhole,
  OctagonAlert,
  TriangleAlert,
} from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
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
          <p>Form setor tabungan akan aktif pada tahap tabungan dan dana darurat.</p>
        </div>
      ) : null}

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
