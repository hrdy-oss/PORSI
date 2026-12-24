import { CircleAlert, RefreshCw } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';

export function AppSplash() {
  return (
    <div
      role="status"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center"
    >
      <LogoMark className="size-12 rounded-[15px]" />
      <div>
        <p className="font-display text-2xl font-bold tracking-[-0.03em] text-ink">Porsi</p>
        <p className="mt-1 text-sm text-ink-secondary-strong">Menyiapkan data di perangkatmu…</p>
      </div>
    </div>
  );
}

export function AppErrorScreen({
  message,
  onRetry,
}: {
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5">
      <div
        role="alert"
        className="w-full max-w-md rounded-[var(--radius-card)] border border-divider bg-surface p-6 sm:p-8"
      >
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-[13px] bg-danger-soft text-danger-strong"
        >
          <CircleAlert className="size-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold text-ink">
          Data lokal belum bisa dibuka
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary-strong">
          {message ?? 'Terjadi kesalahan saat membaca penyimpanan di perangkat ini.'}
        </p>
        {onRetry ? (
          <Button
            className="mt-5"
            onClick={onRetry}
            iconLeft={<RefreshCw aria-hidden="true" className="size-4" />}
          >
            Coba lagi
          </Button>
        ) : null}
      </div>
    </main>
  );
}
