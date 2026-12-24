import { Circle, CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ChoiceCardProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}

/**
 * Native radio input styled as a selectable card. Keyboard behaviour, grouping
 * and screen-reader semantics come from the native input.
 */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  icon,
  className,
}: ChoiceCardProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3.5 rounded-[var(--radius-card)] border p-4 sm:p-5',
        'transition-[border-color,background-color] duration-150',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
        checked
          ? 'border-primary bg-primary-soft/50'
          : 'border-divider bg-surface hover:border-ink-secondary/40 hover:bg-background',
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      {icon ? (
        <span
          aria-hidden="true"
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-[13px]',
            checked ? 'bg-primary text-white' : 'bg-background text-ink-secondary-strong',
          )}
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-base font-semibold text-ink">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-sm leading-relaxed text-ink-secondary-strong">
            {description}
          </span>
        ) : null}
      </span>
      <span aria-hidden="true" className="mt-0.5 shrink-0">
        {checked ? (
          <CircleCheck className="size-5 text-primary" />
        ) : (
          <Circle className="size-5 text-ink-secondary" />
        )}
      </span>
    </label>
  );
}
