import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AppDataContext,
  type AppDataContextValue,
  type AppDataStatus,
} from '@/app/providers/appDataContext';
import { bootstrapApp, type AppBootstrapData } from '@/app/services/bootstrap';
import { completeOnboarding as completeOnboardingService } from '@/features/onboarding/onboardingService';
import type { OnboardingInput } from '@/features/onboarding/onboardingSchema';
import { switchFinancialMode } from '@/features/settings/settingsService';
import type { FinancialMode } from '@/types/domain';

function toMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Terjadi kesalahan saat membuka data lokal.';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AppDataStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AppBootstrapData>({});
  const [loadNonce, setLoadNonce] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    bootstrapApp()
      .then((result) => {
        if (cancelled || !mountedRef.current) return;
        setData(result);
        setError(null);
        setStatus('ready');
      })
      .catch((cause: unknown) => {
        if (cancelled || !mountedRef.current) return;
        setError(toMessage(cause));
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [loadNonce]);

  const reload = useCallback(() => {
    setStatus('loading');
    setError(null);
    setLoadNonce((nonce) => nonce + 1);
  }, []);

  const completeOnboarding = useCallback(async (input: OnboardingInput) => {
    const result = await completeOnboardingService(input);
    if (!mountedRef.current) return;
    setData(result);
    setStatus('ready');
    setError(null);
  }, []);

  const switchMode = useCallback(async (mode: FinancialMode) => {
    const profile = await switchFinancialMode(mode);
    if (!mountedRef.current) return;
    setData((current) => ({ ...current, profile }));
  }, []);

  const value = useMemo<AppDataContextValue>(
    () => ({
      status,
      error,
      profile: data.profile,
      settings: data.settings,
      reminders: data.reminders,
      completeOnboarding,
      switchMode,
      reload,
    }),
    [status, error, data, completeOnboarding, switchMode, reload],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
