import type { PeriodType } from '@/types/domain';

/** Period bounds use explicit local date keys (YYYY-MM-DD), never UTC dates. */

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local calendar date key, e.g. "2026-12-24". */
export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Local midnight for a date key. Throws for malformed keys. */
export function dateKeyToLocalDate(key: string): Date {
  if (!isValidDateKey(key)) throw new Error(`Tanggal tidak valid: ${key}`);
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Whole-day difference between two local date keys (b - a). */
export function differenceInDays(startKey: string, endKey: string): number {
  const start = dateKeyToLocalDate(startKey);
  const end = dateKeyToLocalDate(endKey);
  const ms =
    Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  return Math.round(ms / 86_400_000);
}

export interface PeriodBounds {
  startDate: string;
  endDate: string;
}

export interface CustomPeriodInput {
  startDate: string;
  endDate: string;
}

/**
 * Periods start on Monday for weekly mode and on the 1st for monthly mode.
 * Custom bounds are validated and used as given.
 */
export function getPeriodBounds(
  periodType: PeriodType,
  reference: Date = new Date(),
  custom?: CustomPeriodInput,
): PeriodBounds {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());

  switch (periodType) {
    case 'daily':
      return { startDate: toLocalDateKey(today), endDate: toLocalDateKey(today) };
    case 'weekly': {
      const offsetFromMonday = (today.getDay() + 6) % 7;
      const start = addDays(today, -offsetFromMonday);
      const end = addDays(start, 6);
      return { startDate: toLocalDateKey(start), endDate: toLocalDateKey(end) };
    }
    case 'monthly': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return { startDate: toLocalDateKey(start), endDate: toLocalDateKey(end) };
    }
    case 'custom': {
      if (!custom || !isValidDateKey(custom.startDate) || !isValidDateKey(custom.endDate)) {
        throw new Error('Periode kustom membutuhkan tanggal mulai dan selesai yang valid.');
      }
      if (custom.endDate < custom.startDate) {
        throw new Error('Tanggal selesai tidak boleh sebelum tanggal mulai.');
      }
      return { startDate: custom.startDate, endDate: custom.endDate };
    }
  }
}

/** Start/end instants (local day boundaries) for filtering ISO timestamps. */
export function periodBoundsToInstants(bounds: PeriodBounds): { start: Date; end: Date } {
  const start = dateKeyToLocalDate(bounds.startDate);
  const end = dateKeyToLocalDate(bounds.endDate);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Converts a local date input into an ISO instant. Today's date keeps the current
 * time; other dates are anchored at local noon so the local day never shifts.
 */
export function dateKeyToOccurredAt(dateKey: string, now: Date = new Date()): string {
  if (!isValidDateKey(dateKey)) throw new Error(`Tanggal tidak valid: ${dateKey}`);
  if (dateKey === toLocalDateKey(now)) return now.toISOString();
  const date = dateKeyToLocalDate(dateKey);
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
}

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const monthYearFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatDateKeyLong(key: string, options?: { weekday?: boolean }): string {
  const date = dateKeyToLocalDate(key);
  if (options?.weekday) return longDateFormatter.format(date);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatPeriodLabel(periodType: PeriodType, bounds: PeriodBounds): string {
  if (periodType === 'monthly' && bounds.startDate.slice(0, 7) === bounds.endDate.slice(0, 7)) {
    return monthYearFormatter.format(dateKeyToLocalDate(bounds.startDate));
  }
  if (bounds.startDate === bounds.endDate) {
    return shortDateFormatter.format(dateKeyToLocalDate(bounds.startDate));
  }
  return `${shortDateFormatter.format(dateKeyToLocalDate(bounds.startDate))} – ${shortDateFormatter.format(
    dateKeyToLocalDate(bounds.endDate),
  )}`;
}

/** Relative label for the local time: "Hari ini", "Kemarin", or a formatted date. */
export function formatRelativeDateKey(key: string, now: Date = new Date()): string {
  const today = toLocalDateKey(now);
  if (key === today) return 'Hari ini';
  if (key === toLocalDateKey(addDays(now, -1))) return 'Kemarin';
  return formatDateKeyLong(key);
}

export const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string; description: string }> = [
  { value: 'daily', label: 'Harian', description: 'Anggaran dihitung ulang setiap hari.' },
  { value: 'weekly', label: 'Mingguan', description: 'Periode Senin sampai Minggu.' },
  { value: 'monthly', label: 'Bulanan', description: 'Periode tanggal 1 sampai akhir bulan.' },
  {
    value: 'custom',
    label: 'Kustom',
    description: 'Tentukan sendiri tanggal mulai dan selesai.',
  },
];
