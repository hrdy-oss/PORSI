import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { AppErrorScreen, AppSplash } from '@/app/layouts/AppStatusScreens';
import { useAppData } from '@/app/providers/appDataContext';

/** App shell routes require completed onboarding. */
export function RequireOnboarding({ children }: { children: ReactNode }) {
  const { status, error, profile, reload } = useAppData();

  if (status === 'loading') return <AppSplash />;
  if (status === 'error') return <AppErrorScreen message={error} onRetry={reload} />;
  if (!profile?.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

/** Onboarding is only reachable before completion. */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const { status, error, profile, reload } = useAppData();

  if (status === 'loading') return <AppSplash />;
  if (status === 'error') return <AppErrorScreen message={error} onRetry={reload} />;
  if (profile?.onboardingCompleted) return <Navigate to="/" replace />;
  return <>{children}</>;
}
