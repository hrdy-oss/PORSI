import { PorsiDatabase } from '@/db/schema';

let activeDb: PorsiDatabase | null = null;

/** Returns the shared local database, creating it lazily on first use. */
export function getDb(): PorsiDatabase {
  if (!activeDb) {
    activeDb = new PorsiDatabase('porsi');
  }
  return activeDb;
}

/** Test helper: closes and deletes the current database, then starts a fresh one. */
export async function resetAppDatabaseForTests(name?: string): Promise<PorsiDatabase> {
  if (activeDb) {
    await activeDb.delete();
    activeDb = null;
  }
  activeDb = new PorsiDatabase(name ?? `porsi-test-${crypto.randomUUID()}`);
  return activeDb;
}

/** Test helper: reopens the same database, simulating a full page reload. */
export async function reopenAppDatabaseForTests(name: string): Promise<PorsiDatabase> {
  if (activeDb) {
    activeDb.close();
  }
  activeDb = new PorsiDatabase(name);
  return activeDb;
}

export function getActiveDatabaseName(): string | null {
  return activeDb?.name ?? null;
}
