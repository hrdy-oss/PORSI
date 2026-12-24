import { useSyncExternalStore } from 'react';

/**
 * Tiny in-memory signal so mounted views (Beranda, Riwayat) refetch after any
 * mutation, including Undo which does not navigate. Not persisted.
 */
let version = 0;
const listeners = new Set<() => void>();

export function notifyDataChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function subscribeDataVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDataVersion(): number {
  return version;
}

export function useDataVersion(): number {
  return useSyncExternalStore(subscribeDataVersion, getDataVersion, getDataVersion);
}
