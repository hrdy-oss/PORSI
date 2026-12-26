import { Plus } from 'lucide-react';
import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { NAV_ITEMS, type NavItem } from '@/components/navigation/navItems';
import { cn } from '@/lib/cn';

function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.end) return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

const TAB_COUNT = NAV_ITEMS.length;
/** Horizontal travel (px) before a press becomes a drag instead of a tap. */
const DRAG_THRESHOLD = 8;
const SPRING = 'duration-[420ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]';

/**
 * Floating tab bar (light or dark with the theme). The active tab's icon rises
 * into a circle sitting in a notch carved out of the bar. Tap a tab, or drag
 * along the bar: the circle follows the finger and snaps to the nearest tab.
 */
function TabIndicator({ position, dragging }: { position: number; dragging: boolean }) {
  const visible = position >= 0;
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-y-0 left-0 w-1/4',
        dragging ? 'transition-none' : `transition-[transform,opacity] ${SPRING}`,
        visible ? 'opacity-100' : 'opacity-0',
      )}
      style={{ transform: `translateX(${Math.max(position, 0) * 100}%)` }}
    >
      {/* Notch: a smooth valley painted in the page colour, cut into the bar's top edge. */}
      <svg
        viewBox="0 0 104 34"
        className="absolute -top-px left-1/2 h-[34px] w-[104px] -translate-x-1/2 fill-background"
      >
        <path d="M0 0 C 22 0 22 34 52 34 C 82 34 82 0 104 0 Z" />
      </svg>
      <span
        className={cn(
          'absolute -top-[22px] left-1/2 size-12 -translate-x-1/2 rounded-full bg-nav-indicator',
          'shadow-[0_8px_18px_-6px_rgba(0,0,0,0.45)] transition-transform duration-200',
          dragging && 'scale-110',
        )}
      />
    </div>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      draggable={false}
      className={cn(
        'relative z-10 flex h-16 select-none flex-col items-center justify-center rounded-[18px] no-underline',
        'focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-nav-indicator',
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          `size-[22px] shrink-0 transition-[transform,color] ${SPRING}`,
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
  const navigate = useNavigate();
  const activeIndex = NAV_ITEMS.findIndex((item) => isItemActive(item, pathname));

  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const gesture = useRef<{ pointerId: number; startX: number; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);

  const dragging = dragPosition !== null;
  const shownIndex = dragging ? Math.round(dragPosition) : activeIndex;

  function positionAt(bar: HTMLElement, clientX: number): number {
    const rect = bar.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * TAB_COUNT - 0.5;
    return Math.min(Math.max(raw, 0), TAB_COUNT - 1);
  }

  function onPointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    gesture.current = { pointerId: event.pointerId, startX: event.clientX, dragging: false };
  }

  function onPointerMove(event: PointerEvent<HTMLUListElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.dragging) {
      if (Math.abs(event.clientX - current.startX) < DRAG_THRESHOLD) return;
      current.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const next = positionAt(event.currentTarget, event.clientX);
    if (dragPosition !== null && Math.round(next) !== Math.round(dragPosition)) {
      navigator.vibrate?.(6);
    }
    setDragPosition(next);
  }

  function endGesture(event: PointerEvent<HTMLUListElement>, commit: boolean) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (!current.dragging) return;
    suppressClick.current = true;
    const target = Math.round(positionAt(event.currentTarget, event.clientX));
    setDragPosition(null);
    if (commit && target !== activeIndex) void navigate(NAV_ITEMS[target]!.to);
  }

  function onClickCapture(event: MouseEvent<HTMLUListElement>) {
    // A drag ends with a click on whichever tab is under the finger: swallow it.
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[var(--z-nav)] bg-gradient-to-t from-background from-55% to-transparent pb-safe lg:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-lg items-end gap-2.5 px-4 pt-10">
        <ul
          className="relative grid h-16 flex-1 touch-none grid-cols-4 rounded-[22px] bg-nav shadow-[var(--nav-shadow)]"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => endGesture(event, true)}
          onPointerCancel={(event) => endGesture(event, false)}
          onClickCapture={onClickCapture}
        >
          <TabIndicator position={dragPosition ?? activeIndex} dragging={dragging} />
          {NAV_ITEMS.map((item, index) => (
            <li key={item.to}>
              <TabLink item={item} active={index === shownIndex} />
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Catat transaksi baru"
          className={cn(
            'flex size-16 shrink-0 items-center justify-center rounded-[22px] bg-nav text-nav-indicator shadow-[var(--nav-shadow)]',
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
