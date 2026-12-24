import { useOutletContext } from 'react-router';

export interface ShellContextValue {
  openQuickAdd: (intent?: 'pemasukan' | 'pengeluaran' | 'setor-tabungan') => void;
}

export function useShell(): ShellContextValue {
  return useOutletContext<ShellContextValue>();
}
