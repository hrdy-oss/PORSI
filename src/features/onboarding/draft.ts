import type { OnboardingInput } from '@/features/onboarding/onboardingSchema';
import { addDays, toLocalDateKey } from '@/lib/dates';
import type { FinancialMode, PeriodType } from '@/types/domain';

export interface OnboardingDraft {
  mode: FinancialMode | null;
  periodType: PeriodType | null;
  customStartDate: string;
  customEndDate: string;
  openingCash: number | null;
  firstIncomeAmount: number | null;
  firstIncomeSourceId: string | null;
  firstIncomeDescription: string;
  firstIncomeDate: string;
  goalTitle: string;
  goalTarget: number | null;
  goalDeadline: string;
  reminderEnabled: boolean;
  reminderTime: string;
}

export const ONBOARDING_STEP_COUNT = 9;

export const ONBOARDING_STEP_TITLES = [
  'Selamat datang',
  'Mode keuangan',
  'Alokasi tetap',
  'Periode keuangan',
  'Saldo kas awal',
  'Pemasukan pertama',
  'Target tabungan',
  'Pengingat',
  'Selesai',
] as const;

export const OPTIONAL_STEPS = new Set([4, 5, 6]);

export function createInitialDraft(now: Date = new Date()): OnboardingDraft {
  const todayKey = toLocalDateKey(now);
  return {
    mode: null,
    periodType: null,
    customStartDate: todayKey,
    customEndDate: toLocalDateKey(addDays(now, 29)),
    openingCash: null,
    firstIncomeAmount: null,
    firstIncomeSourceId: null,
    firstIncomeDescription: '',
    firstIncomeDate: todayKey,
    goalTitle: '',
    goalTarget: null,
    goalDeadline: '',
    reminderEnabled: false,
    reminderTime: '20:00',
  };
}

export function hasFirstIncome(draft: OnboardingDraft): boolean {
  return (
    draft.firstIncomeAmount !== null ||
    draft.firstIncomeDescription.trim() !== '' ||
    draft.firstIncomeSourceId !== null
  );
}

export function hasSavingsGoal(draft: OnboardingDraft): boolean {
  return draft.goalTitle.trim() !== '' || draft.goalTarget !== null || draft.goalDeadline !== '';
}

export function buildOnboardingInput(draft: OnboardingDraft): OnboardingInput {
  if (!draft.mode) throw new Error('Mode keuangan belum dipilih.');
  if (!draft.periodType) throw new Error('Periode keuangan belum dipilih.');

  const firstIncome = hasFirstIncome(draft)
    ? {
        amount: draft.firstIncomeAmount ?? 0,
        sourceId: draft.firstIncomeSourceId ?? '',
        description: draft.firstIncomeDescription.trim(),
        dateKey: draft.firstIncomeDate,
      }
    : null;

  const savingsGoal = hasSavingsGoal(draft)
    ? {
        title: draft.goalTitle.trim(),
        targetAmount: draft.goalTarget ?? 0,
        ...(draft.goalDeadline ? { deadline: draft.goalDeadline } : {}),
      }
    : null;

  return {
    mode: draft.mode,
    periodType: draft.periodType,
    ...(draft.periodType === 'custom'
      ? {
          customPeriod: {
            startDate: draft.customStartDate,
            endDate: draft.customEndDate,
          },
        }
      : {}),
    openingCash: draft.openingCash,
    firstIncome,
    savingsGoal,
    reminder: { enabled: draft.reminderEnabled, localTime: draft.reminderTime },
  };
}
