import { ArrowDownLeft, ArrowUpRight, CircleAlert, Info, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { BUCKET_LABEL } from '@/features/transactions/labels';
import {
  deleteTransaction,
  getTransactionDetail,
  PAYMENT_METHOD_LABELS,
  type TransactionDetail,
} from '@/features/transactions/transactionService';
import { cn } from '@/lib/cn';
import { formatRupiah } from '@/lib/currency';
import { formatDateKeyLong } from '@/lib/dates';

export interface TransactionDetailSheetProps {
  transactionId: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  /** Called after a successful soft delete; the parent shows the Undo flash and closes. */
  onDeleted: (id: string) => void;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-ink-secondary-strong">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

/**
 * Read-only transaction detail with edit and confirmed soft-delete actions.
 * Rendered over the history route via URL state so closing returns to the same
 * scroll position without losing list state.
 */
export function TransactionDetailSheet({
  transactionId,
  onClose,
  onEdit,
  onDeleted,
}: TransactionDetailSheetProps) {
  const [state, setState] = useState<{
    id: string;
    detail?: TransactionDetail | null;
    error?: string;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTransactionDetail(transactionId)
      .then((detail) => {
        if (cancelled) return;
        setState({ id: transactionId, detail });
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setState({
          id: transactionId,
          error: cause instanceof Error ? cause.message : 'Detail transaksi gagal dimuat.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [transactionId]);

  const current = state?.id === transactionId ? state : null;
  const detail = current?.detail ?? null;
  const notFound = current !== null && !current.error && detail === null;
  const title = notFound ? 'Transaksi tidak ditemukan' : 'Detail transaksi';
  const description = notFound
    ? 'Transaksi ini mungkin sudah dihapus atau tautannya tidak valid.'
    : undefined;

  async function handleDelete(id: string) {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTransaction(id);
      onDeleted(id);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'Transaksi gagal dihapus.');
    } finally {
      setDeleting(false);
    }
  }

  const isIncome = detail?.type === 'income';
  const isSavingsDeposit = detail?.type === 'savings_deposit';
  const isEmergencyWithdrawal = detail?.type === 'emergency_withdrawal';
  const canEdit = detail?.type === 'income' || detail?.type === 'expense';
  const allocationDetail = detail?.allocationDetail;
  const confirmed = allocationDetail
    ? Math.min(allocationDetail.confirmedSavingsAmount, allocationDetail.savingsAmount)
    : 0;
  const pending = allocationDetail ? Math.max(0, allocationDetail.savingsAmount - confirmed) : 0;

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !deleting) onClose();
      }}
      title={title}
      description={description}
    >
      {!current ? (
        <p className="py-4 text-sm text-ink-secondary-strong" aria-busy="true">
          Memuat detail transaksi…
        </p>
      ) : null}

      {current?.error ? (
        <div className="flex flex-col gap-4 pt-2">
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger-strong"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{current.error}</span>
          </p>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        </div>
      ) : null}

      {notFound ? (
        <div className="pt-2">
          <Button variant="secondary" fullWidth onClick={onClose}>
            Tutup
          </Button>
        </div>
      ) : null}

      {detail ? (
        <div className="pt-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            {detail.type === 'income' ? (
              <Badge tone="primary" icon={<ArrowDownLeft className="size-3.5" />}>
                Pemasukan
              </Badge>
            ) : detail.type === 'expense' ? (
              <Badge
                tone={detail.allocation === 'wants' ? 'wants' : 'neutral'}
                icon={<ArrowUpRight className="size-3.5" />}
              >
                Pengeluaran
                {detail.allocation ? ` · ${BUCKET_LABEL[detail.allocation]}` : ''}
              </Badge>
            ) : detail.type === 'savings_deposit' ? (
              <Badge tone="savings" icon={<ArrowDownLeft className="size-3.5" />}>
                Setoran tabungan
              </Badge>
            ) : (
              <Badge tone="neutral" icon={<ArrowUpRight className="size-3.5" />}>
                Penarikan dana darurat
              </Badge>
            )}
          </div>

          <p
            className={cn(
              'tabular-nums mt-4 break-words font-display text-3xl font-bold leading-none',
              isIncome
                ? 'text-primary-strong'
                : isSavingsDeposit
                  ? 'text-savings-strong'
                  : 'text-ink',
            )}
          >
            {isIncome || isSavingsDeposit
              ? '+'
              : detail.type === 'expense' || isEmergencyWithdrawal
                ? '\u2212'
                : ''}
            {formatRupiah(detail.amount)}
          </p>
          <p className="mt-2 break-words font-display text-lg font-semibold text-ink">
            {detail.title}
          </p>

          <dl className="mt-4 divide-y divide-divider border-y border-divider text-sm">
            <DetailRow label="Tanggal">
              {formatDateKeyLong(detail.localDate, { weekday: true })}
            </DetailRow>
            {detail.type === 'income' ? (
              <DetailRow label="Sumber">{detail.sourceName ?? 'Sumber tidak ditemukan'}</DetailRow>
            ) : null}
            {detail.type === 'expense' ? (
              <DetailRow label="Kategori">
                {detail.categoryName ?? 'Kategori tidak ditemukan'}
              </DetailRow>
            ) : null}
            {detail.paymentMethod ? (
              <DetailRow label="Metode pembayaran">
                {PAYMENT_METHOD_LABELS[detail.paymentMethod]}
              </DetailRow>
            ) : null}
            {detail.note ? (
              <DetailRow label="Catatan">
                <span className="whitespace-pre-wrap font-normal">{detail.note}</span>
              </DetailRow>
            ) : null}
          </dl>

          {isIncome && allocationDetail ? (
            <div className="mt-5 rounded-[var(--radius-card)] border border-divider bg-background p-4">
              <h3 className="font-display text-base font-semibold text-ink">
                Alokasi tetap 50/30/20
              </h3>
              <dl className="mt-2 flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary-strong">Kebutuhan (50%)</dt>
                  <dd className="tabular-nums font-medium text-primary-strong">
                    {formatRupiah(allocationDetail.needsAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary-strong">Keinginan (30%)</dt>
                  <dd className="tabular-nums font-medium text-wants-strong">
                    {formatRupiah(allocationDetail.wantsAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary-strong">Rencana tabungan (20%)</dt>
                  <dd className="tabular-nums font-medium text-savings-strong">
                    {formatRupiah(allocationDetail.savingsAmount)}
                  </dd>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 border-t border-divider pt-2.5">
                  <dt className="text-ink-secondary-strong">Sudah disisihkan</dt>
                  <dd className="tabular-nums font-medium text-savings-strong">
                    {formatRupiah(confirmed)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary-strong">Belum disisihkan</dt>
                  <dd className="tabular-nums font-medium text-ink">{formatRupiah(pending)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink-secondary-strong">
                Porsi 50/30/20 terkunci dan dihitung ulang otomatis saat pemasukan diubah. Tabungan
                baru dianggap nyata setelah kamu sisihkan.
              </p>
            </div>
          ) : null}

          {isIncome && !allocationDetail ? (
            <p className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger-strong">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                Alokasi untuk pemasukan ini tidak ditemukan. Data mungkin perlu dipulihkan.
              </span>
            </p>
          ) : null}

          {canEdit && !confirming ? (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => {
                  setConfirming(true);
                  setDeleteError(null);
                }}
                className="text-danger-strong hover:border-danger/30 hover:bg-danger-soft"
                iconLeft={<Trash2 aria-hidden="true" className="size-4" />}
              >
                Hapus
              </Button>
              <Button
                onClick={() => onEdit(detail.id)}
                iconLeft={<Pencil aria-hidden="true" className="size-4" />}
              >
                Ubah
              </Button>
            </div>
          ) : (
            <section
              aria-labelledby="judul-konfirmasi-hapus"
              className="mt-6 rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft/50 p-4"
            >
              <h3
                id="judul-konfirmasi-hapus"
                className="font-display text-base font-semibold text-danger-strong"
              >
                Hapus transaksi ini?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                Transaksi akan dihapus dari riwayat dan ringkasan anggaran. Kamu bisa
                mengurungkannya lewat tombol Urungkan yang muncul setelahnya.
                {isIncome
                  ? ' Jika pemasukan ini punya tabungan terkonfirmasi, penghapusan akan ditolak.'
                  : ''}
              </p>
              {deleteError ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-[var(--radius-button)] border border-danger/30 bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-danger-strong"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>{deleteError}</span>
                </p>
              ) : null}
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  autoFocus
                  disabled={deleting}
                  onClick={() => {
                    setConfirming(false);
                    setDeleteError(null);
                  }}
                >
                  Batal
                </Button>
                <Button
                  variant="danger"
                  loading={deleting}
                  onClick={() => handleDelete(detail.id)}
                  iconLeft={
                    !deleting ? <Trash2 aria-hidden="true" className="size-4" /> : undefined
                  }
                >
                  Ya, hapus
                </Button>
              </div>
            </section>
          )}

          {!canEdit && !confirming ? (
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-secondary-strong">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Riwayat setoran dan penarikan tabungan dipertahankan dan tidak dapat diubah atau
                dihapus dari transaksi.
              </span>
            </p>
          ) : null}

          {isIncome && !confirming ? (
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-secondary-strong">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Pemasukan dengan tabungan yang sudah dikonfirmasi tidak bisa dihapus, supaya porsi
                tabunganmu tidak hilang diam-diam.
              </span>
            </p>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}
