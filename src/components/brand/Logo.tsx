import { Link } from 'react-router';
import { cn } from '@/lib/cn';

interface LogoProps {
  className?: string;
  /** Renders a plain mark without the wordmark. */
  markOnly?: boolean;
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-primary-soft',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none">
        <rect x="3" y="5" width="12" height="3.2" rx="1.6" fill="var(--primary)" />
        <rect x="3" y="10.4" width="8" height="3.2" rx="1.6" fill="var(--wants)" />
        <rect x="3" y="15.8" width="5" height="3.2" rx="1.6" fill="var(--savings)" />
      </svg>
    </span>
  );
}

export function Logo({ className, markOnly = false }: LogoProps) {
  return (
    <Link
      to="/"
      aria-label="Porsi — Beranda"
      className={cn(
        'inline-flex min-h-11 items-center gap-2.5 rounded-[var(--radius-button)]',
        'text-ink no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        className,
      )}
    >
      <LogoMark />
      {markOnly ? null : (
        <span translate="no" className="font-display text-[1.375rem] font-bold tracking-[-0.03em]">
          Porsi
        </span>
      )}
    </Link>
  );
}
