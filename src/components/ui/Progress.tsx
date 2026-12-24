import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ProgressTone = 'primary' | 'wants' | 'savings' | 'danger';

const toneClass: Record<ProgressTone, string> = {
  primary: 'bg-primary',
  wants: 'bg-wants',
  savings: 'bg-savings',
  danger: 'bg-danger-strong',
};

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Raw value. Values outside 0–100 are clamped for the bar. Null renders an empty track. */
  value: number | null;
  /** Accessible name for the meter. */
  label: string;
  /** Spoken value when the raw number matters (e.g. "120% dari anggaran"). */
  valueText?: string;
  tone?: ProgressTone;
  size?: 'sm' | 'md';
}

export function clampPercent(value: number | null): number {
  if (value === null || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function Progress({
  value,
  label,
  valueText,
  tone = 'primary',
  size = 'md',
  className,
  ...props
}: ProgressProps) {
  const clamped = clampPercent(value);
  const now = value !== null && Number.isFinite(value) ? Math.round(value) : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.max(0, now))}
      aria-valuetext={valueText}
      className={cn(
        'relative w-full overflow-hidden rounded-full bg-background',
        size === 'sm' ? 'h-1.5' : 'h-2.5',
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          toneClass[tone],
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
