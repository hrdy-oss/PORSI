import type { AppBootstrapData } from '@/app/services/bootstrap';
import { getDb } from '@/db/database';
import {
  onboardingInputSchema,
  type OnboardingInput,
} from '@/features/onboarding/onboardingSchema';
import { createIncomeWithAllocation } from '@/features/income/incomeService';
import { dateKeyToOccurredAt, getPeriodBounds } from '@/lib/dates';
import { ensureCatalogSeeded, getIncomeSourceById } from '@/repositories/catalogRepository';
import { buildPeriod } from '@/repositories/periodRepository';
import { getProfile, putProfile, PROFILE_ID } from '@/repositories/profileRepository';
import type { AppSettings, ReminderSettingsRecord, SavingsGoal, UserProfile } from '@/types/domain';

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Persists the whole onboarding result atomically: profile, settings, first period,
 * optional opening cash, optional first income + fixed allocation, optional goal,
 * and reminder preferences. No login or network is involved.
 */
export async function completeOnboarding(input: OnboardingInput): Promise<AppBootstrapData> {
  const parsed = onboardingInputSchema.parse(input);
  const now = new Date();
  const timestamp = now.toISOString();

  await ensureCatalogSeeded(now);

  if (parsed.firstIncome) {
    const source = await getIncomeSourceById(parsed.firstIncome.sourceId);
    if (!source || source.mode !== parsed.mode) {
      throw new Error('Sumber pemasukan tidak sesuai dengan mode yang dipilih.');
    }
  }

  const bounds = getPeriodBounds(
    parsed.periodType,
    now,
    parsed.periodType === 'custom' ? parsed.customPeriod : undefined,
  );

  const db = getDb();
  return db.transaction(
    'rw',
    [
      db.profile,
      db.settings,
      db.budgetPeriods,
      db.openingCash,
      db.goals,
      db.reminders,
      db.transactions,
      db.allocations,
      db.incomeSources,
      db.meta,
    ],
    async () => {
      const existing = await getProfile();
      const profile: UserProfile = {
        id: PROFILE_ID,
        mode: parsed.mode,
        onboardingCompleted: true,
        locale: 'id-ID',
        currency: 'IDR',
        createdAt: existing?.createdAt ?? timestamp,
        updatedAt: timestamp,
      };
      await putProfile(profile);

      const settings: AppSettings = {
        id: 'app',
        periodType: parsed.periodType,
        hideAmounts: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await db.settings.put(settings);

      await db.budgetPeriods.put(buildPeriod(bounds, now));

      if (parsed.openingCash !== null && parsed.openingCash > 0) {
        await db.openingCash.put({
          id: crypto.randomUUID(),
          amount: parsed.openingCash,
          recordedAt: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }

      if (parsed.firstIncome) {
        await createIncomeWithAllocation({
          amount: parsed.firstIncome.amount,
          sourceId: parsed.firstIncome.sourceId,
          description: parsed.firstIncome.description,
          occurredAt: dateKeyToOccurredAt(parsed.firstIncome.dateKey, now),
          mode: parsed.mode,
        });
      }

      if (parsed.savingsGoal) {
        const goal: SavingsGoal = {
          id: crypto.randomUUID(),
          title: parsed.savingsGoal.title,
          targetAmount: parsed.savingsGoal.targetAmount,
          ...(parsed.savingsGoal.deadline ? { deadline: parsed.savingsGoal.deadline } : {}),
          status: 'active',
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await db.goals.put(goal);
      }

      const reminders: ReminderSettingsRecord = {
        id: 'default',
        enabled: parsed.reminder.enabled,
        localTime: parsed.reminder.localTime,
        timezone: getDeviceTimezone(),
        dailyCheckInEnabled: parsed.reminder.enabled,
        budgetAlertsEnabled: parsed.reminder.enabled,
        savingsRemindersEnabled: parsed.reminder.enabled,
        updatedAt: timestamp,
      };
      await db.reminders.put(reminders);

      await db.meta.put({ key: 'lastOnboardingAt', value: timestamp });

      return { profile, settings, reminders };
    },
  );
}
