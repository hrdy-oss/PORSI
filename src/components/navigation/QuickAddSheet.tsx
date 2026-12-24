import { ArrowDownLeft, ArrowUpRight, PiggyBank, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { Sheet } from '@/components/ui/Sheet';
import { QUICK_ADD_ACTIONS, type QuickAddIntent } from '@/components/navigation/navItems';
import { cn } from '@/lib/cn';

const intentIcon: Record<QuickAddIntent, LucideIcon> = {
  pemasukan: ArrowDownLeft,
  pengeluaran: ArrowUpRight,
  'setor-tabungan': PiggyBank,
};

const intentTone: Record<QuickAddIntent, string> = {
  pemasukan: 'bg-primary-soft text-primary-strong',
  pengeluaran: 'bg-wants-soft text-wants-strong',
  'setor-tabungan': 'bg-savings-soft text-savings-strong',
};

interface QuickAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickAddSheet({ open, onOpenChange }: QuickAddSheetProps) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Catat apa hari ini?"
      description="Pilih salah satu. Semua data tersimpan di perangkatmu."
    >
      <ul className="flex flex-col gap-2 pt-1">
        {QUICK_ADD_ACTIONS.map((action) => {
          const Icon = intentIcon[action.intent];
          return (
            <li key={action.intent}>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  // Lets the form return to where quick-add was opened after saving or cancelling.
                  navigate(action.to, { state: { from: location.pathname } });
                }}
                className={cn(
                  'group flex w-full items-start gap-3.5 rounded-[var(--radius-button)] border border-divider',
                  'bg-surface p-4 text-left transition-colors duration-150',
                  'hover:border-primary/30 hover:bg-background active:scale-[0.99]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-[13px]',
                    intentTone[action.intent],
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-semibold text-ink">
                    {action.label}
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-ink-secondary-strong">
                    {action.description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
