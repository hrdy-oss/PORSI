import { Plus } from 'lucide-react';
import { NavLink } from 'react-router';
import {
  MOBILE_LEFT_ITEMS,
  MOBILE_RIGHT_ITEMS,
  type NavItem,
} from '@/components/navigation/navItems';
import { cn } from '@/lib/cn';

function MobileNavLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'flex min-h-14 flex-col items-center justify-center gap-1 rounded-[12px] px-1 text-xs no-underline',
          'transition-colors duration-150 active:scale-[0.97]',
          'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary',
          isActive ? 'bg-primary-soft text-primary-strong' : 'text-ink-secondary-strong',
        )
      }
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span>{item.label}</span>
    </NavLink>
  );
}

interface BottomNavProps {
  onQuickAdd: () => void;
}

export function BottomNav({ onQuickAdd }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-[var(--z-nav)] border-t border-divider bg-surface pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1 px-2 pt-1.5">
        {MOBILE_LEFT_ITEMS.map((item) => (
          <li key={item.to}>
            <MobileNavLink item={item} />
          </li>
        ))}

        {MOBILE_RIGHT_ITEMS.map((item) => (
          <li key={item.to}>
            <MobileNavLink item={item} />
          </li>
        ))}

        <li className="flex justify-end pr-1">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Catat transaksi baru"
            className={cn(
              '-mt-5 flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary text-white',
              'shadow-[0_6px_16px_-6px_rgba(73,101,83,0.55)] transition-[transform,background-color] duration-150',
              'hover:bg-primary-strong active:scale-95',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
          >
            <Plus aria-hidden="true" className="size-6" />
          </button>
        </li>
      </ul>
    </nav>
  );
}
