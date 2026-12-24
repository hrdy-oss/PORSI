import { getDb } from '@/db/database';
import { buildDefaultCategories, buildDefaultIncomeSources } from '@/db/defaults';
import type { Category, FinancialMode, IncomeSource } from '@/types/domain';

/**
 * Idempotently inserts default categories and income sources for both modes.
 * Existing rows are never overwritten, so user edits (later phases) survive.
 */
export async function ensureCatalogSeeded(now: Date = new Date()): Promise<void> {
  const db = getDb();
  const timestamp = now.toISOString();

  await db.transaction('rw', db.categories, db.incomeSources, async () => {
    const existingCategories = new Set(
      (await db.categories.toCollection().primaryKeys()) as string[],
    );
    const categories = buildDefaultCategories(timestamp).filter(
      (category) => !existingCategories.has(category.id),
    );
    if (categories.length > 0) await db.categories.bulkAdd(categories);

    const existingSources = new Set(
      (await db.incomeSources.toCollection().primaryKeys()) as string[],
    );
    const sources = buildDefaultIncomeSources(timestamp).filter(
      (source) => !existingSources.has(source.id),
    );
    if (sources.length > 0) await db.incomeSources.bulkAdd(sources);
  });
}

export async function listCategoriesByMode(mode: FinancialMode): Promise<Category[]> {
  return getDb().categories.where('mode').equals(mode).toArray();
}

export async function listAllCategories(): Promise<Category[]> {
  return getDb().categories.toArray();
}

export async function getCategoryById(id: string): Promise<Category | undefined> {
  return getDb().categories.get(id);
}

export async function listIncomeSourcesByMode(mode: FinancialMode): Promise<IncomeSource[]> {
  return getDb().incomeSources.where('mode').equals(mode).toArray();
}

export async function listAllIncomeSources(): Promise<IncomeSource[]> {
  return getDb().incomeSources.toArray();
}

export async function getIncomeSourceById(id: string): Promise<IncomeSource | undefined> {
  return getDb().incomeSources.get(id);
}
