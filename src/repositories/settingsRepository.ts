import { getDb } from '@/db/database';
import type { AppSettings } from '@/types/domain';

export const SETTINGS_ID = 'app' as const;

export async function getSettings(): Promise<AppSettings | undefined> {
  return getDb().settings.get(SETTINGS_ID);
}

export async function putSettings(settings: AppSettings): Promise<void> {
  await getDb().settings.put(settings);
}

export async function updateSettings(patch: Partial<Omit<AppSettings, 'id' | 'createdAt'>>) {
  return getDb().transaction('rw', getDb().settings, async () => {
    const current = await getDb().settings.get(SETTINGS_ID);
    if (!current) throw new Error('Pengaturan aplikasi belum tersedia.');
    const updated: AppSettings = { ...current, ...patch, updatedAt: new Date().toISOString() };
    await getDb().settings.put(updated);
    return updated;
  });
}
