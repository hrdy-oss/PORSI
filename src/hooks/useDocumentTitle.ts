import { useEffect } from 'react';

/** Sets a per-route document title, e.g. "Transaksi · Porsi". */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Porsi`;
  }, [title]);
}
