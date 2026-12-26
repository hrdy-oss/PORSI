import { useCallback, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { BottomNav } from '@/components/navigation/BottomNav';
import { QuickAddSheet } from '@/components/navigation/QuickAddSheet';
import { Sidebar } from '@/components/navigation/Sidebar';
import type { ShellContextValue } from '@/components/navigation/shellContext';
import { FlashBanner } from '@/features/transactions/FlashBanner';

export function AppShell() {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const location = useLocation();

  const openQuickAdd = useCallback(() => setQuickAddOpen(true), []);

  const context: ShellContextValue = { openQuickAdd };

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#konten-utama"
        className="sr-only z-[60] rounded-[var(--radius-button)] bg-primary px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Lewati ke konten utama
      </a>

      <Sidebar onQuickAdd={openQuickAdd} />

      <header className="sticky top-0 z-[var(--z-nav)] border-b border-divider bg-background pt-safe lg:hidden">
        <div className="flex h-14 items-center px-5">
          <Logo />
        </div>
      </header>

      <div className="lg:pl-[var(--sidebar-width)]">
        <main
          id="konten-utama"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl px-5 pb-36 pt-5 outline-none sm:px-8 lg:px-12 lg:pb-16 lg:pt-10 xl:px-16"
        >
          <FlashBanner />
          <div key={location.pathname} className="porsi-page-enter">
            <Outlet context={context} />
          </div>
        </main>
      </div>

      <BottomNav onQuickAdd={openQuickAdd} />
      <QuickAddSheet open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </div>
  );
}
