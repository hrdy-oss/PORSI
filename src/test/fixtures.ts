import { resetAppDatabaseForTests } from '@/db/database';
import type { OnboardingInput } from '@/features/onboarding/onboardingSchema';
import { completeOnboarding } from '@/features/onboarding/onboardingService';

export async function freshDatabase(name?: string) {
  return resetAppDatabaseForTests(name);
}

export function minimalOnboardingInput(overrides: Partial<OnboardingInput> = {}): OnboardingInput {
  return {
    mode: 'student',
    periodType: 'monthly',
    openingCash: null,
    firstIncome: null,
    savingsGoal: null,
    reminder: { enabled: false, localTime: '20:00' },
    ...overrides,
  };
}

/** Seeds a completed onboarding through the real service, like a returning user. */
export async function seedOnboarding(overrides: Partial<OnboardingInput> = {}) {
  return completeOnboarding(minimalOnboardingInput(overrides));
}
