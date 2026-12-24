import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Visually hides the title/description while keeping them for assistive tech. */
  hideHeader?: boolean;
  className?: string;
  /** Accessible label for the close button. Defaults to "Tutup". */
  closeLabel?: string;
}

/**
 * Responsive overlay primitive built on Radix Dialog.
 * Mobile: bottom sheet (24px top radius). Desktop (sm+): centered dialog.
 * Focus trap, Escape-to-close and focus restoration come from Radix.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  hideHeader = false,
  className,
  closeLabel = 'Tutup',
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="porsi-overlay fixed inset-0 z-50 bg-[#202722]/45" />
        <Dialog.Content
          className={cn(
            'porsi-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col overflow-hidden',
            'rounded-t-[var(--radius-sheet)] border border-divider bg-surface text-ink',
            'shadow-[var(--shadow-sheet)] outline-none',
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(92vw,28rem)]',
            'sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-sheet)]',
            className,
          )}
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-divider sm:hidden"
          />
          <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-4 sm:px-6 sm:pt-6">
            <div className={cn('min-w-0', hideHeader && 'sr-only')}>
              <Dialog.Title className="font-display text-xl font-semibold text-ink">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-ink-secondary-strong">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <IconButton label={closeLabel} className="-mr-1 -mt-1">
                <X aria-hidden="true" className="size-5" />
              </IconButton>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6 sm:pb-6">
            {children}
          </div>

          {footer ? (
            <div className="border-t border-divider px-5 pb-safe pt-4 sm:px-6 sm:pb-6">
              {footer}
            </div>
          ) : (
            <div aria-hidden="true" className="h-2 pb-safe sm:hidden" />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
