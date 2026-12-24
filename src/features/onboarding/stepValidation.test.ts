import { describe, expect, it } from 'vitest';
import {
  buildOnboardingInput,
  createInitialDraft,
  type OnboardingDraft,
} from '@/features/onboarding/draft';
import { validateStep } from '@/features/onboarding/stepValidation';
import { addDays, toLocalDateKey } from '@/lib/dates';

const reference = new Date(2026, 11, 24, 10, 0);
const todayKey = toLocalDateKey(reference);
const dayKey = (offset: number) => toLocalDateKey(addDays(reference, offset));

function draft(overrides: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return { ...createInitialDraft(reference), ...overrides };
}

function errorKeys(errors: Record<string, string>) {
  return Object.keys(errors).sort();
}

describe('createInitialDraft', () => {
  it('starts empty with honest defaults', () => {
    const initial = createInitialDraft(reference);
    expect(initial).toMatchObject({
      mode: null,
      periodType: null,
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
    });
    expect(initial.customStartDate).toBe(todayKey);
    expect(initial.customEndDate).toBe(dayKey(29));
  });
});

describe('validateStep', () => {
  it('allows informational steps and optional steps left empty', () => {
    expect(validateStep(0, draft(), reference)).toEqual({});
    expect(validateStep(2, draft(), reference)).toEqual({});
    expect(validateStep(4, draft(), reference)).toEqual({});
    expect(validateStep(5, draft(), reference)).toEqual({});
    expect(validateStep(6, draft(), reference)).toEqual({});
    expect(validateStep(7, draft(), reference)).toEqual({});
    expect(validateStep(8, draft(), reference)).toEqual({});
  });

  it('requires a mode on step 1', () => {
    expect(validateStep(1, draft(), reference)).toEqual({
      mode: 'Pilih salah satu mode keuangan.',
    });
    expect(validateStep(1, draft({ mode: 'student' }), reference)).toEqual({});
    expect(validateStep(1, draft({ mode: 'income' }), reference)).toEqual({});
  });

  it('validates the period choice and custom date range', () => {
    expect(validateStep(3, draft(), reference)).toEqual({
      periodType: 'Pilih periode keuangan.',
    });
    expect(validateStep(3, draft({ periodType: 'monthly' }), reference)).toEqual({});
    expect(
      validateStep(
        3,
        draft({
          periodType: 'custom',
          customStartDate: '2026-12-10',
          customEndDate: '2027-01-09',
        }),
        reference,
      ),
    ).toEqual({});

    expect(
      errorKeys(
        validateStep(
          3,
          draft({
            periodType: 'custom',
            customStartDate: '2026-12-10',
            customEndDate: '2026-12-09',
          }),
          reference,
        ),
      ),
    ).toEqual(['customEndDate']);
    expect(
      validateStep(
        3,
        draft({ periodType: 'custom', customStartDate: '', customEndDate: '' }),
        reference,
      ),
    ).toEqual({
      customStartDate: 'Tentukan tanggal mulai yang valid.',
      customEndDate: 'Tentukan tanggal selesai yang valid.',
    });
    expect(
      validateStep(
        3,
        draft({ periodType: 'custom', customStartDate: '2026-01-01', customEndDate: '2027-01-03' }),
        reference,
      ).customEndDate,
    ).toBe('Periode kustom maksimal 366 hari.');
  });

  it('accepts an empty first income step but requires every field once started', () => {
    expect(
      validateStep(
        5,
        draft({
          firstIncomeAmount: 1_000_000,
          firstIncomeSourceId: 'src:student:uang-saku-bulanan',
          firstIncomeDescription: 'Uang saku',
          firstIncomeDate: todayKey,
        }),
        reference,
      ),
    ).toEqual({});

    const errors = validateStep(5, draft({ firstIncomeAmount: 50_000 }), reference);
    expect(errorKeys(errors)).toEqual(['firstIncomeDescription', 'firstIncomeSourceId']);

    const zero = validateStep(
      5,
      draft({
        firstIncomeAmount: 0,
        firstIncomeSourceId: 'src:student:beasiswa',
        firstIncomeDescription: 'Beasiswa',
        firstIncomeDate: todayKey,
      }),
      reference,
    );
    expect(zero).toEqual({ firstIncomeAmount: 'Nominal harus lebih dari Rp0.' });

    const descriptionOnly = validateStep(
      5,
      draft({ firstIncomeDescription: 'Ada catatan' }),
      reference,
    );
    expect(errorKeys(descriptionOnly)).toEqual(['firstIncomeAmount', 'firstIncomeSourceId']);
  });

  it('accepts an empty savings goal step but validates all fields once started', () => {
    expect(
      validateStep(
        6,
        draft({ goalTitle: 'Dana darurat', goalTarget: 2_000_000, goalDeadline: dayKey(30) }),
        reference,
      ),
    ).toEqual({});

    const targetOnly = validateStep(6, draft({ goalTarget: 2_000_000 }), reference);
    expect(errorKeys(targetOnly)).toEqual(['goalTitle']);

    const titleOnly = validateStep(6, draft({ goalTitle: 'Laptop' }), reference);
    expect(errorKeys(titleOnly)).toEqual(['goalTarget']);

    const zeroTarget = validateStep(6, draft({ goalTitle: 'Laptop', goalTarget: 0 }), reference);
    expect(zeroTarget).toEqual({ goalTarget: 'Target tabungan harus lebih dari Rp0.' });

    const pastDeadline = validateStep(
      6,
      draft({ goalTitle: 'Laptop', goalTarget: 1_000, goalDeadline: dayKey(-1) }),
      reference,
    );
    expect(pastDeadline).toEqual({
      goalDeadline: 'Tanggal target tidak boleh sebelum hari ini.',
    });
  });

  it('validates reminder time only when reminders are enabled', () => {
    expect(validateStep(7, draft({ reminderEnabled: true, reminderTime: '' }), reference)).toEqual({
      reminderTime: 'Format jam harus HH:MM, misalnya 20:00.',
    });
    expect(
      validateStep(7, draft({ reminderEnabled: true, reminderTime: '20:00' }), reference),
    ).toEqual({});
    expect(validateStep(7, draft({ reminderEnabled: false, reminderTime: '' }), reference)).toEqual(
      {},
    );
  });
});

describe('buildOnboardingInput', () => {
  it('maps an untouched draft to explicit nulls and no custom period', () => {
    const input = buildOnboardingInput(draft({ mode: 'student', periodType: 'monthly' }));
    expect(input).toEqual({
      mode: 'student',
      periodType: 'monthly',
      openingCash: null,
      firstIncome: null,
      savingsGoal: null,
      reminder: { enabled: false, localTime: '20:00' },
    });
    expect('customPeriod' in input).toBe(false);
  });

  it('includes custom period, first income, and goal only when present', () => {
    const input = buildOnboardingInput(
      draft({
        mode: 'income',
        periodType: 'custom',
        customStartDate: '2026-12-01',
        customEndDate: '2026-12-31',
        openingCash: 100_000,
        firstIncomeAmount: 5_000_000,
        firstIncomeSourceId: 'src:income:gaji',
        firstIncomeDescription: '  Gaji Desember  ',
        firstIncomeDate: '2026-12-24',
        goalTitle: '  Dana darurat ',
        goalTarget: 10_000_000,
        goalDeadline: '2027-06-30',
        reminderEnabled: true,
        reminderTime: '19:00',
      }),
    );
    expect(input).toEqual({
      mode: 'income',
      periodType: 'custom',
      customPeriod: { startDate: '2026-12-01', endDate: '2026-12-31' },
      openingCash: 100_000,
      firstIncome: {
        amount: 5_000_000,
        sourceId: 'src:income:gaji',
        description: 'Gaji Desember',
        dateKey: '2026-12-24',
      },
      savingsGoal: { title: 'Dana darurat', targetAmount: 10_000_000, deadline: '2027-06-30' },
      reminder: { enabled: true, localTime: '19:00' },
    });
  });

  it('throws when required choices are missing', () => {
    expect(() => buildOnboardingInput(draft({ periodType: 'monthly' }))).toThrow();
    expect(() => buildOnboardingInput(draft({ mode: 'student' }))).toThrow();
  });
});
