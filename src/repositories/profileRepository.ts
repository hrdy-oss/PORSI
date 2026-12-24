import { getDb } from '@/db/database';
import type { FinancialMode, UserProfile } from '@/types/domain';

export const PROFILE_ID = 'local-profile';

export async function getProfile(): Promise<UserProfile | undefined> {
  return getDb().profile.get(PROFILE_ID);
}

export async function putProfile(profile: UserProfile): Promise<void> {
  await getDb().profile.put(profile);
}

/** Changes the experience mode only. Records, categories and allocations stay untouched. */
export async function updateProfileMode(mode: FinancialMode): Promise<UserProfile> {
  return getDb().transaction('rw', getDb().profile, async () => {
    const profile = await getDb().profile.get(PROFILE_ID);
    if (!profile) throw new Error('Profil belum tersedia. Selesaikan persiapan terlebih dahulu.');
    const updated: UserProfile = { ...profile, mode, updatedAt: new Date().toISOString() };
    await getDb().profile.put(updated);
    return updated;
  });
}
