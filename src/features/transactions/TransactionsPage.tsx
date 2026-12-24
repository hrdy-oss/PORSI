import { ArrowDownLeft, ArrowUpRight, Info, ReceiptText } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { useShell } from '@/components/navigation/shellContext';
import { Card } from '@/components/ui/Card';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const ACTION_COPY: Record<string, string> = {
  pemasukan: 'Form tambah pemasukan akan aktif pada tahap pencatatan transaksi.',
  pengeluaran: 'Form catat pengeluaran akan aktif pada tahap pencatatan transaksi.',
};

export function TransactionsPage() {
  useDocumentTitle('Transaksi');
  const { openQuickAdd } = useShell();
  const [searchParams] = useSearchParams();
  const aksi = searchParams.get('aksi');
  const notice = aksi ? ACTION_COPY[aksi] : undefined;

  return (
    <>
      <PageHeader
        title="Transaksi"
        description="Semua pemasukan dan pengeluaran yang kamu catat akan muncul di sini, dikelompokkan per tanggal."
      />

      {notice ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[var(--radius-button)] border border-savings/30 bg-savings-soft px-4 py-3 text-sm text-savings-strong"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}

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
          <button
            type="button"
            onClick={() => openQuickAdd('pemasukan')}
            className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-button)] bg-primary px-4 text-[0.9375rem] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-primary-strong active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowDownLeft aria-hidden="true" className="size-4.5" />
            Tambah pemasukan
          </button>
          <button
            type="button"
            onClick={() => openQuickAdd('pengeluaran')}
            className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-button)] border border-divider bg-surface px-4 text-[0.9375rem] font-medium text-ink transition-colors duration-150 hover:bg-primary-soft/60 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowUpRight aria-hidden="true" className="size-4.5" />
            Catat pengeluaran
          </button>
        </div>
      </Card>
    </>
  );
}
