import { hasFirstIncome, hasSavingsGoal, type OnboardingDraft } from '@/features/onboarding/draft';
import { differenceInDays, isValidDateKey, toLocalDateKey } from '@/lib/dates';

export type StepErrors = Record<string, string>;

/**
 * Validates a single onboarding step before allowing "Lanjut".
 * Optional steps (opening cash, first income, savings target) may be skipped.
 */
export function validateStep(
  step: number,
  draft: OnboardingDraft,
  now: Date = new Date(),
): StepErrors {
  const errors: StepErrors = {};
  const todayKey = toLocalDateKey(now);

  switch (step) {
    case 1: {
      if (!draft.mode) errors.mode = 'Pilih salah satu mode keuangan.';
      break;
    }
    case 3: {
      if (!draft.periodType) {
        errors.periodType = 'Pilih periode keuangan.';
        break;
      }
      if (draft.periodType === 'custom') {
        if (!isValidDateKey(draft.customStartDate)) {
          errors.customStartDate = 'Tentukan tanggal mulai yang valid.';
        }
        if (!isValidDateKey(draft.customEndDate)) {
          errors.customEndDate = 'Tentukan tanggal selesai yang valid.';
        }
        if (isValidDateKey(draft.customStartDate) && isValidDateKey(draft.customEndDate)) {
          if (draft.customEndDate < draft.customStartDate) {
            errors.customEndDate = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
          } else if (differenceInDays(draft.customStartDate, draft.customEndDate) > 365) {
            errors.customEndDate = 'Periode kustom maksimal 366 hari.';
          }
        }
      }
      break;
    }
    case 5: {
      if (!hasFirstIncome(draft)) break;
      if (draft.firstIncomeAmount === null) {
        errors.firstIncomeAmount = 'Masukkan nominal pemasukan.';
      } else if (draft.firstIncomeAmount <= 0) {
        errors.firstIncomeAmount = 'Nominal harus lebih dari Rp0.';
      }
      if (!draft.firstIncomeSourceId) {
        errors.firstIncomeSourceId = 'Pilih sumber pemasukan.';
      }
      if (draft.firstIncomeDescription.trim() === '') {
        errors.firstIncomeDescription = 'Tulis keterangan pemasukan ini.';
      }
      if (!isValidDateKey(draft.firstIncomeDate)) {
        errors.firstIncomeDate = 'Tanggal pemasukan tidak valid.';
      }
      break;
    }
    case 6: {
      if (!hasSavingsGoal(draft)) break;
      if (draft.goalTitle.trim() === '') {
        errors.goalTitle = 'Beri nama target tabunganmu.';
      }
      if (draft.goalTarget === null) {
        errors.goalTarget = 'Masukkan target tabungan.';
      } else if (draft.goalTarget <= 0) {
        errors.goalTarget = 'Target tabungan harus lebih dari Rp0.';
      }
      if (draft.goalDeadline !== '') {
        if (!isValidDateKey(draft.goalDeadline)) {
          errors.goalDeadline = 'Tanggal target tidak valid.';
        } else if (draft.goalDeadline < todayKey) {
          errors.goalDeadline = 'Tanggal target tidak boleh sebelum hari ini.';
        }
      }
      break;
    }
    case 7: {
      if (draft.reminderEnabled && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.reminderTime)) {
        errors.reminderTime = 'Format jam harus HH:MM, misalnya 20:00.';
      }
      break;
    }
    default:
      break;
  }

  return errors;
}
