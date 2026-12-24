import { getDb } from '@/db/database';
import type { ReminderSettingsRecord } from '@/types/domain';

export async function getReminders(): Promise<ReminderSettingsRecord | undefined> {
  return getDb().reminders.get('default');
}

export async function putReminders(record: ReminderSettingsRecord): Promise<void> {
  await getDb().reminders.put(record);
}
