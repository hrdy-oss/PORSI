const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

/** Formats an integer rupiah amount, e.g. 1250000 -> "Rp1.250.000". */
export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return rupiahFormatter.format(Math.round(amount));
}

/** Formats a plain integer with Indonesian thousands separators, e.g. 25000 -> "25.000". */
export function formatNumber(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(amount));
}

/** Parses user input such as "25.000" or "Rp 25000" into a non-negative integer, or null. */
export function parseRupiahInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 0) return null;
  const value = Number.parseInt(digits, 10);
  return Number.isSafeInteger(value) ? value : null;
}
