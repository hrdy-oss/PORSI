import { Plus } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { NAV_ITEMS, type NavItem } from '@/components/navigation/navItems';
import { cn } from '@/lib/cn';

function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.end) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

/**
 * Dark floating tab bar. The active tab's icon rises into a bright circle that
 * sits in a notch carved out of the bar; circle and notch slide between tabs.
 */
function TabIndicator({ index }: { index: number }) {
  const visible = index >= 0;
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-y-0 left-0 w-1/4',
        'transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]',
        visible ? 'opacity-100' : 'opacity-0',
      )}
      style={{ transform: `translateX(${Math.max(index, 0) * 100}%)` }}
    >
      {/* Notch: a smooth valley painted in the page colour, cut into the bar's top edge. */}
      <svg
        viewBox="0 0 104 34"
        className="absolute -top-px left-1/2 h-[34px] w-[104px] -translate-x-1/2 fill-background"
      >
        <path d="M0 0 C 22 0 22 34 52 34 C 82 34 82 0 104 0 Z" />
      </svg>
      <span className="absolute -top-[22px] left-1/2 size-12 -translate-x-1/2 rounded-full bg-nav-indicator shadow-[0_8px_18px_-6px_rgba(0,0,0,0.45)]" />
    </div>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={cn(
        'relative z-10 flex h-16 flex-col items-center justify-center rounded-[18px] no-underline',
        'focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-nav-indicator',
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'size-[22px] shrink-0 transition-[transform,color] duration-[420ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]',
          active ? '-translate-y-[30px] text-nav-indicator-icon' : 'text-nav-icon',
        )}
        strokeWidth={active ? 2.25 : 2}
      />
      <span
        className={cn(
          'absolute bottom-2.5 text-[11px] font-semibold leading-none text-nav-indicator',
          'transition-[opacity,transform] duration-300',
          active ? 'translate-y-0 opacity-100 delay-100' : 'translate-y-1 opacity-0',
        )}
      >
        {item.label}
      </span>
    </NavLink>
  );
}

interface BottomNavProps {
  onQuickAdd: () => void;
}

export function BottomNav({ onQuickAdd }: BottomNavProps) {
  const { pathname } = useLocation();
  const activeIndex = NAV_ITEMS.findIndex((item) => isItemActive(item, pathname));

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-[var(--z-nav)] bg-background pb-safe lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-end gap-2.5 px-4 pt-7">
        <ul className="relative grid h-16 flex-1 grid-cols-4 rounded-[22px] bg-nav">
          <TabIndicator index={activeIndex} />
          {NAV_ITEMS.map((item, index) => (
            <li key={item.to}>
              <TabLink item={item} active={index === activeIndex} />
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Catat transaksi baru"
          className={cn(
            'flex size-16 shrink-0 items-center justify-center rounded-[22px] bg-nav text-nav-indicator',
            'transition-transform duration-150 active:scale-95',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          )}
        >
          <Plus aria-hidden="true" className="size-6" strokeWidth={2.5} />
        </button>
      </div>
    </nav>
  );
}
