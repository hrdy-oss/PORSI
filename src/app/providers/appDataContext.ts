import { createContext, useContext } from 'react';
import type { OnboardingInput } from '@/features/onboarding/onboardingSchema';
import type {
  AppSettings,
  FinancialMode,
  ReminderSettingsRecord,
  UserProfile,
} from '@/types/domain';

export type AppDataStatus = 'loading' | 'ready' | 'error';

export interface AppDataContextValue {
  status: AppDataStatus;
  error: string | null;
  profile?: UserProfile;
  settings?: AppSettings;
  reminders?: ReminderSettingsRecord;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  switchMode: (mode: FinancialMode) => Promise<void>;
  reload: () => void;
}

export const AppDataContext = createContext<AppDataContextValue | null>(null);

export function useAppData(): AppDataContextValue {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData harus dipakai di dalam AppProvider.');
  return value;
}
