import { z } from 'zod';
import { MAX_INCOME_AMOUNT } from '@/engines/allocation/allocateIncome';
import { differenceInDays, isValidDateKey, toLocalDateKey } from '@/lib/dates';

const MAX_TARGET_AMOUNT = MAX_INCOME_AMOUNT;

export const onboardingInputSchema = z
  .object({
    mode: z.enum(['student', 'income'], { error: 'Pilih mode keuangan terlebih dahulu.' }),
    periodType: z.enum(['daily', 'weekly', 'monthly', 'custom'], {
      error: 'Pilih periode keuangan.',
    }),
    customPeriod: z
      .object({
        startDate: z.string().refine(isValidDateKey, 'Tanggal mulai tidak valid.'),
        endDate: z.string().refine(isValidDateKey, 'Tanggal selesai tidak valid.'),
      })
      .optional(),
    openingCash: z
      .number()
      .int('Saldo kas awal harus berupa angka bulat rupiah.')
      .min(0, 'Saldo kas awal tidak boleh negatif.')
      .nullable(),
    firstIncome: z
      .object({
        amount: z
          .number({ error: 'Masukkan nominal pemasukan.' })
          .int('Nominal harus berupa angka bulat rupiah.')
          .positive('Nominal harus lebih dari Rp0.')
          .max(MAX_INCOME_AMOUNT, 'Nominal pemasukan terlalu besar.'),
        sourceId: z.string().min(1, 'Pilih sumber pemasukan.'),
        description: z.string().trim().min(1, 'Tulis keterangan pemasukan ini.'),
        dateKey: z.string().refine(isValidDateKey, 'Tanggal pemasukan tidak valid.'),
      })
      .nullable(),
    savingsGoal: z
      .object({
        title: z.string().trim().min(1, 'Beri nama target tabunganmu.'),
        targetAmount: z
          .number({ error: 'Masukkan target tabungan.' })
          .int('Target tabungan harus berupa angka bulat rupiah.')
          .positive('Target tabungan harus lebih dari Rp0.')
          .max(MAX_TARGET_AMOUNT, 'Target tabungan terlalu besar.'),
        deadline: z.string().refine(isValidDateKey, 'Tanggal target tidak valid.').optional(),
      })
      .nullable(),
    reminder: z.object({
      enabled: z.boolean(),
      localTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format jam harus HH:MM, misalnya 20:00.'),
    }),
  })
  .superRefine((value, ctx) => {
    if (value.periodType === 'custom') {
      if (!value.customPeriod) {
        ctx.addIssue({
          code: 'custom',
          path: ['customPeriod'],
          message: 'Tentukan tanggal mulai dan selesai periode kustom.',
        });
        return;
      }
      const { startDate, endDate } = value.customPeriod;
      if (isValidDateKey(startDate) && isValidDateKey(endDate)) {
        if (endDate < startDate) {
          ctx.addIssue({
            code: 'custom',
            path: ['customPeriod', 'endDate'],
            message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
          });
        } else if (differenceInDays(startDate, endDate) > 365) {
          ctx.addIssue({
            code: 'custom',
            path: ['customPeriod', 'endDate'],
            message: 'Periode kustom maksimal 366 hari.',
          });
        }
      }
    }

    if (value.savingsGoal?.deadline) {
      const todayKey = toLocalDateKey(new Date());
      if (value.savingsGoal.deadline < todayKey) {
        ctx.addIssue({
          code: 'custom',
          path: ['savingsGoal', 'deadline'],
          message: 'Tanggal target tidak boleh sebelum hari ini.',
        });
      }
    }
  });

export type OnboardingInput = z.infer<typeof onboardingInputSchema>;
