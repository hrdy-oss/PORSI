import { getDb } from '@/db/database';
import type { OpeningCashRecord } from '@/types/domain';

export async function listOpeningCash(): Promise<OpeningCashRecord[]> {
  return getDb().openingCash.toArray();
}

export async function putOpeningCash(record: OpeningCashRecord): Promise<void> {
  await getDb().openingCash.put(record);
}
