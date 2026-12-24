import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  [
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap',
    'font-sans font-medium transition-[background-color,color,border-color,opacity,transform]',
    'duration-150 ease-out active:scale-[0.98]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-50',
    'aria-disabled:cursor-progress aria-disabled:opacity-70',
  ].join(' '),
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-primary-strong',
        secondary:
          'border border-divider bg-surface text-ink hover:border-primary/30 hover:bg-primary-soft/60',
        ghost: 'bg-transparent text-ink hover:bg-primary-soft/70',
        danger: 'bg-danger-strong text-white hover:bg-danger-strong/90',
      },
      size: {
        sm: 'h-11 rounded-[var(--radius-button)] px-3 text-sm',
        md: 'h-11 rounded-[var(--radius-button)] px-4 text-[0.9375rem]',
        lg: 'h-12 rounded-[var(--radius-button)] px-5 text-base',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      fullWidth: false,
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Keeps the label visible, shows a spinner beside it, blocks clicks and keeps focus. */
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  fullWidth,
  loading = false,
  disabled,
  iconLeft,
  iconRight,
  children,
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : iconLeft}
      {children}
      {iconRight}
    </button>
  );
}
