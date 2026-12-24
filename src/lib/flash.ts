import { useSyncExternalStore } from 'react';

export interface FlashMessage {
  id: number;
  tone: 'success' | 'danger';
  message: string;
  /** When present, the banner offers "Urungkan" for a just-deleted transaction. */
  undoTransactionId?: string;
}

let current: FlashMessage | null = null;
let sequence = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setFlash(input: Omit<FlashMessage, 'id'>): void {
  sequence += 1;
  current = { ...input, id: sequence };
  emit();
}

export function clearFlash(): void {
  if (!current) return;
  current = null;
  emit();
}

export function getFlash(): FlashMessage | null {
  return current;
}

export function subscribeFlash(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFlash(): FlashMessage | null {
  return useSyncExternalStore(subscribeFlash, getFlash, getFlash);
}
