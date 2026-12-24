import { ChevronDown, CircleAlert } from 'lucide-react';
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string;
  children: ReactNode;
  containerClassName?: string;
}

export function Select({
  id,
  label,
  hint,
  error,
  optionalLabel,
  children,
  className,
  containerClassName,
  required,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = `${selectId}-hint`;
  const errorId = `${selectId}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className={cn('flex flex-col gap-2', containerClassName)}>
      <label
        htmlFor={selectId}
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
          'relative flex h-12 items-center rounded-[var(--radius-input)] border bg-surface',
          'transition-colors duration-150 focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
          error ? 'border-danger-strong' : 'border-divider hover:border-ink-secondary/40',
        )}
      >
        <select
          id={selectId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'h-full w-full min-w-0 appearance-none bg-transparent pl-3.5 pr-10 text-base text-ink outline-none',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 size-4 text-ink-secondary-strong"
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
