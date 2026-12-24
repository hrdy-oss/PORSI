import { ensureCatalogSeeded } from '@/repositories/catalogRepository';
import { getProfile } from '@/repositories/profileRepository';
import { getReminders } from '@/repositories/reminderRepository';
import { getSettings } from '@/repositories/settingsRepository';
import type { AppSettings, ReminderSettingsRecord, UserProfile } from '@/types/domain';

export interface AppBootstrapData {
  profile?: UserProfile;
  settings?: AppSettings;
  reminders?: ReminderSettingsRecord;
}

/**
 * Loads the persisted state needed by the shell. Seeding is idempotent, so this
 * runs safely on every reload and across multiple tabs.
 */
export async function bootstrapApp(): Promise<AppBootstrapData> {
  await ensureCatalogSeeded();
  const [profile, settings, reminders] = await Promise.all([
    getProfile(),
    getSettings(),
    getReminders(),
  ]);
  return { profile, settings, reminders };
}
