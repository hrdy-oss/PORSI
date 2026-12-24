import { listCategoriesByMode, listIncomeSourcesByMode } from '@/repositories/catalogRepository';
import type { Category, FinancialMode, IncomeSource } from '@/types/domain';

export async function listIncomeSourcesForMode(mode: FinancialMode): Promise<IncomeSource[]> {
  return listIncomeSourcesByMode(mode);
}

export async function listCategoriesForMode(mode: FinancialMode): Promise<Category[]> {
  return listCategoriesByMode(mode);
}
