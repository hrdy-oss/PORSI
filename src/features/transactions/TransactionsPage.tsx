import { useLocation, useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { TransactionDetailSheet } from '@/features/transactions/TransactionDetailSheet';
import { TransactionFormSheet } from '@/features/transactions/TransactionFormSheet';
import { TransactionHistory } from '@/features/transactions/TransactionHistory';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { setFlash } from '@/lib/flash';

interface SheetParams {
  aksi?: 'pemasukan' | 'pengeluaran';
  ubah?: string;
  lihat?: string;
}

function buildSearch(next: SheetParams): string {
  const search = new URLSearchParams();
  if (next.lihat) search.set('lihat', next.lihat);
  else if (next.ubah) search.set('ubah', next.ubah);
  else if (next.aksi) search.set('aksi', next.aksi);
  const text = search.toString();
  return text ? `?${text}` : '';
}

/**
 * Transaction hub. History is the base view; forms and detail are URL state:
 *   /transaksi?aksi=pemasukan|pengeluaran  → create sheet
 *   /transaksi?ubah=<id>                   → edit sheet
 *   /transaksi?lihat=<id>                  → detail sheet
 * Keeping the list mounted underneath preserves scroll position when a sheet closes.
 */
export function TransactionsPage() {
  useDocumentTitle('Transaksi');
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: unknown } | null;
  const rawFrom = typeof state?.from === 'string' ? state.from : undefined;
  // Only same-app paths are honoured as a return destination; /transaksi falls back to the list.
  const returnPath =
    rawFrom &&
    rawFrom.startsWith('/') &&
    !rawFrom.startsWith('//') &&
    !rawFrom.startsWith('/transaksi')
      ? rawFrom
      : undefined;

  const params = new URLSearchParams(location.search);
  const lihat = params.get('lihat')?.trim() ?? '';
  const ubah = params.get('ubah')?.trim() ?? '';
  const aksi = params.get('aksi');
  const detailId = lihat !== '' ? lihat : null;
  const editId = !detailId && ubah !== '' ? ubah : null;
  const createType: 'income' | 'expense' | null =
    !detailId && !editId && aksi === 'pemasukan'
      ? 'income'
      : !detailId && !editId && aksi === 'pengeluaran'
        ? 'expense'
        : null;

  function goTo(next: SheetParams, options?: { replace?: boolean }) {
    navigate(
      { pathname: '/transaksi', search: buildSearch(next) },
      { replace: options?.replace ?? false, state: location.state },
    );
  }

  function closeToBase() {
    if (returnPath) {
      navigate(returnPath, { replace: true, state: null });
    } else {
      navigate({ pathname: '/transaksi', search: '' }, { replace: true, state: null });
    }
  }

  function handleSaved(message: string) {
    setFlash({ tone: 'success', message });
    navigate(returnPath ?? '/transaksi', { replace: true, state: null });
  }

  function handleDeleted(transactionId: string) {
    setFlash({
      tone: 'success',
      message: 'Transaksi dihapus. Kamu bisa mengurungkannya sekarang.',
      undoTransactionId: transactionId,
    });
    closeToBase();
  }

  return (
    <>
      <PageHeader
        title="Transaksi"
        description="Semua pemasukan dan pengeluaran yang kamu catat, dikelompokkan per tanggal. Cari, saring, lalu buka detail untuk mengubah atau menghapus."
      />

      <TransactionHistory
        onOpenDetail={(id) => goTo({ lihat: id })}
        onCreate={(type) => goTo({ aksi: type === 'income' ? 'pemasukan' : 'pengeluaran' })}
      />

      {detailId ? (
        <TransactionDetailSheet
          key={`detail:${detailId}`}
          transactionId={detailId}
          onClose={closeToBase}
          onEdit={(id) => goTo({ ubah: id }, { replace: true })}
          onDeleted={handleDeleted}
        />
      ) : null}

      {editId ? (
        <TransactionFormSheet
          key={`edit:${editId}`}
          kind="edit"
          transactionId={editId}
          onClose={closeToBase}
          onSaved={handleSaved}
        />
      ) : null}

      {createType ? (
        <TransactionFormSheet
          key={`create:${createType}`}
          kind="create"
          createType={createType}
          onClose={closeToBase}
          onSaved={handleSaved}
        />
      ) : null}
    </>
  );
}
