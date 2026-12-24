import { CheckCircle2, CircleAlert, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { restoreTransaction } from '@/features/transactions/transactionService';
import { cn } from '@/lib/cn';
import { clearFlash, setFlash, useFlash } from '@/lib/flash';

/**
 * App-wide feedback banner for transaction actions. It lives in AppShell so a
 * success message survives navigation (e.g. saving from quick-add back to Beranda)
 * and offers "Urungkan" for a just-deleted transaction. Not persisted across reloads.
 */
export function FlashBanner() {
  const flash = useFlash();
  const [undo, setUndo] = useState<{ id: number; busy: boolean } | null>(null);

  if (!flash) return null;

  const isSuccess = flash.tone === 'success';
  const busy = undo?.id === flash.id && undo.busy;

  async function handleUndo() {
    if (!flash?.undoTransactionId) return;
    const flashId = flash.id;
    const transactionId = flash.undoTransactionId;
    setUndo({ id: flashId, busy: true });
    try {
      await restoreTransaction(transactionId);
      setFlash({ tone: 'success', message: 'Transaksi dikembalikan.' });
    } catch (cause) {
      setFlash({
        tone: 'danger',
        message: cause instanceof Error ? cause.message : 'Transaksi gagal dikembalikan.',
      });
    } finally {
      setUndo(null);
    }
  }

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      className={cn(
        'mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-button)] border px-4 py-3 text-sm',
        isSuccess
          ? 'border-primary/25 bg-primary-soft text-primary-strong'
          : 'border-danger/30 bg-danger-soft text-danger-strong',
      )}
    >
      {isSuccess ? (
        <CheckCircle2 aria-hidden="true" className="size-4.5 shrink-0" />
      ) : (
        <CircleAlert aria-hidden="true" className="size-4.5 shrink-0" />
      )}
      <p className="min-w-0 flex-1 basis-48 leading-relaxed">{flash.message}</p>
      {flash.undoTransactionId ? (
        <Button
          variant="secondary"
          size="sm"
          loading={busy}
          onClick={handleUndo}
          iconLeft={!busy ? <RotateCcw aria-hidden="true" className="size-4" /> : undefined}
        >
          Urungkan
        </Button>
      ) : null}
      <IconButton label="Tutup pemberitahuan" onClick={clearFlash} className="-my-2 -mr-2">
        <X aria-hidden="true" className="size-4.5" />
      </IconButton>
    </div>
  );
}
