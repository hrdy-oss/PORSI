import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

const iconButtonVariants = cva(
  [
    'inline-flex size-11 shrink-0 select-none items-center justify-center rounded-[var(--radius-button)]',
    'transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-95',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-50',
  ].join(' '),
  {
    variants: {
      variant: {
        ghost: 'text-ink-secondary-strong hover:bg-primary-soft hover:text-ink',
        secondary: 'border border-divider bg-surface text-ink hover:bg-primary-soft/60',
        primary: 'bg-primary text-white hover:bg-primary-strong',
      },
    },
    defaultVariants: { variant: 'ghost' },
  },
);

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof iconButtonVariants> {
  /** Required accessible name. Starts with the visible label when one exists. */
  label: string;
}

export function IconButton({
  className,
  variant,
  label,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(iconButtonVariants({ variant }), className)}
      {...props}
    />
  );
}
