import { ensureCatalogSeeded } from '@/repositories/catalogRepository';
import { updateProfileMode } from '@/repositories/profileRepository';
import { updateSettings } from '@/repositories/settingsRepository';
import { notifyDataChanged } from '@/lib/dataVersion';
import type { FinancialMode, UserProfile } from '@/types/domain';

/**
 * Switches the experience mode. Historical transactions, allocations and category
 * labels are preserved; the other mode's categories and income sources are seeded
 * and become available without retroactive recategorization.
 */
export async function switchFinancialMode(mode: FinancialMode): Promise<UserProfile> {
  if (mode !== 'student' && mode !== 'income') {
    throw new Error('Mode keuangan tidak dikenal.');
  }
  await ensureCatalogSeeded();
  return updateProfileMode(mode);
}

export async function updateAmountVisibility(hideAmounts: boolean): Promise<void> {
  await updateSettings({ hideAmounts });
  notifyDataChanged();
}
