import { useId } from 'react';
import { formatNumber } from '@/lib/currency';
import { cn } from '@/lib/cn';
import { CircleAlert } from 'lucide-react';

export interface RupiahInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  placeholder?: string;
  required?: boolean;
  id?: string;
  containerClassName?: string;
  autoFocus?: boolean;
}

/**
 * Integer rupiah input. Displays Indonesian thousands separators while storing
 * a plain non-negative integer (or null when empty). Never uses decimals.
 */
export function RupiahInput({
  value,
  onChange,
  label,
  hint,
  error,
  optionalLabel,
  placeholder = '0',
  required,
  id,
  containerClassName,
  autoFocus,
}: RupiahInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');
  const display = value === null ? '' : formatNumber(value);

  return (
    <div className={cn('flex flex-col gap-2', containerClassName)}>
      <label
        htmlFor={inputId}
        className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink"
      >
        <span>
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-1 text-danger-strong">
              *
            </span>
          ) : null}
        </span>
        {optionalLabel ? (
          <span className="text-xs font-normal text-ink-secondary-strong">{optionalLabel}</span>
        ) : null}
      </label>

      <div
        className={cn(
          'flex h-12 items-center overflow-hidden rounded-[var(--radius-input)] border bg-surface',
          'transition-colors duration-150 focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
          error ? 'border-danger-strong' : 'border-divider hover:border-ink-secondary/40',
        )}
      >
        <span
          aria-hidden="true"
          className="flex h-full items-center border-r border-divider bg-background px-3.5 text-sm text-ink-secondary-strong"
        >
          Rp
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={display}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '').slice(0, 13);
            if (digits.length === 0) {
              onChange(null);
              return;
            }
            const parsed = Number.parseInt(digits, 10);
            onChange(Number.isSafeInteger(parsed) ? parsed : null);
          }}
          className="tabular-nums h-full w-full min-w-0 bg-transparent px-3.5 text-base text-ink outline-none placeholder:text-ink-secondary"
        />
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-sm text-danger-strong"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      {hint ? (
        <p id={hintId} className="text-sm text-ink-secondary-strong">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
