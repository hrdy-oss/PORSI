import { Plus, ShieldCheck } from 'lucide-react';
import { NavLink } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { NAV_ITEMS } from '@/components/navigation/navItems';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

interface SidebarProps {
  onQuickAdd: () => void;
}

export function Sidebar({ onQuickAdd }: SidebarProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-[var(--z-sticky)] hidden w-[var(--sidebar-width)] flex-col border-r border-divider bg-surface px-5 pb-6 pt-6 lg:flex">
      <div className="px-1">
        <Logo />
      </div>

      <Button
        className="mt-8"
        size="lg"
        fullWidth
        iconLeft={<Plus aria-hidden="true" className="size-4.5" />}
        onClick={onQuickAdd}
      >
        Catat
      </Button>

      <nav aria-label="Navigasi utama" className="mt-6">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-[var(--radius-button)] px-3 text-[0.9375rem] no-underline',
                      'transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                      isActive
                        ? 'bg-primary-soft font-medium text-primary-strong'
                        : 'text-ink-secondary-strong hover:bg-background hover:text-ink',
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto rounded-[var(--radius-card)] border border-divider bg-background p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-primary" />
          Lokal di perangkatmu
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary-strong">
          Porsi tidak meminta akun bank atau login. Buat cadangan berkala agar data tetap aman.
        </p>
      </div>
    </aside>
  );
}
