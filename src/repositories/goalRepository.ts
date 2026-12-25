import { getDb } from '@/db/database';
import type { SavingsGoal } from '@/types/domain';

export async function listGoals(): Promise<SavingsGoal[]> {
  return (await getDb().goals.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getGoalById(id: string): Promise<SavingsGoal | undefined> {
  return getDb().goals.get(id);
}

export async function putGoal(goal: SavingsGoal): Promise<void> {
  await getDb().goals.put(goal);
}
