import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateKeyToLocalDate,
  dateKeyToOccurredAt,
  differenceInDays,
  formatDateKeyLong,
  formatPeriodLabel,
  formatRelativeDateKey,
  getPeriodBounds,
  isValidDateKey,
  periodBoundsToInstants,
  toLocalDateKey,
} from '@/lib/dates';

describe('date keys', () => {
  it('formats local date keys without UTC shifting', () => {
    const lateEvening = new Date(2026, 11, 24, 23, 45);
    expect(toLocalDateKey(lateEvening)).toBe('2026-12-24');
    const earlyMorning = new Date(2026, 0, 5, 0, 5);
    expect(toLocalDateKey(earlyMorning)).toBe('2026-01-05');
  });

  it('validates real calendar dates only', () => {
    expect(isValidDateKey('2026-12-24')).toBe(true);
    expect(isValidDateKey('2028-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('24-12-2026')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
    expect(() => dateKeyToLocalDate('2026-02-31')).toThrow();
  });

  it('adds days across month and year boundaries', () => {
    expect(toLocalDateKey(addDays(new Date(2026, 11, 24), 10))).toBe('2027-01-03');
    expect(toLocalDateKey(addDays(new Date(2026, 0, 1), -1))).toBe('2025-12-31');
    expect(differenceInDays('2026-12-24', '2027-01-23')).toBe(30);
    expect(differenceInDays('2026-03-01', '2026-02-28')).toBe(-1);
  });
});

describe('getPeriodBounds', () => {
  // Thursday, 24 December 2026.
  const reference = new Date(2026, 11, 24, 15, 30);

  it('returns the same day for daily periods', () => {
    expect(getPeriodBounds('daily', reference)).toEqual({
      startDate: '2026-12-24',
      endDate: '2026-12-24',
    });
  });

  it('starts weekly periods on Monday and ends on Sunday', () => {
    expect(getPeriodBounds('weekly', reference)).toEqual({
      startDate: '2026-12-21',
      endDate: '2026-12-27',
    });
    // Sunday belongs to the week that started the previous Monday.
    expect(getPeriodBounds('weekly', new Date(2026, 11, 27, 8))).toEqual({
      startDate: '2026-12-21',
      endDate: '2026-12-27',
    });
    // Monday starts a fresh week.
    expect(getPeriodBounds('weekly', new Date(2026, 11, 28, 8))).toEqual({
      startDate: '2026-12-28',
      endDate: '2027-01-03',
    });
  });

  it('uses calendar months for monthly periods', () => {
    expect(getPeriodBounds('monthly', reference)).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    expect(getPeriodBounds('monthly', new Date(2028, 1, 10))).toEqual({
      startDate: '2028-02-01',
      endDate: '2028-02-29',
    });
  });

  it('accepts validated custom bounds and rejects invalid ones', () => {
    expect(
      getPeriodBounds('custom', reference, { startDate: '2026-12-10', endDate: '2027-01-09' }),
    ).toEqual({ startDate: '2026-12-10', endDate: '2027-01-09' });
    expect(() => getPeriodBounds('custom', reference)).toThrow();
    expect(() =>
      getPeriodBounds('custom', reference, { startDate: '2026-12-10', endDate: '2026-12-09' }),
    ).toThrow();
    expect(() =>
      getPeriodBounds('custom', reference, { startDate: '2026-02-30', endDate: '2026-03-10' }),
    ).toThrow();
  });
});

describe('instants and labels', () => {
  it('builds inclusive local day boundaries', () => {
    const { start, end } = periodBoundsToInstants({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    expect(toLocalDateKey(start)).toBe('2026-12-01');
    expect(start.getHours()).toBe(0);
    expect(toLocalDateKey(end)).toBe('2026-12-31');
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });

  it("keeps today's time and anchors other dates at local noon", () => {
    const now = new Date(2026, 11, 24, 9, 15, 0);
    expect(dateKeyToOccurredAt('2026-12-24', now)).toBe(now.toISOString());

    const other = new Date(dateKeyToOccurredAt('2026-12-20', now));
    expect(toLocalDateKey(other)).toBe('2026-12-20');
    expect(other.getHours()).toBe(12);
    expect(() => dateKeyToOccurredAt('2026-02-30', now)).toThrow();
  });

  it('formats Indonesian labels for dates and periods', () => {
    expect(formatDateKeyLong('2026-12-24', { weekday: true })).toContain('Kamis');
    expect(formatDateKeyLong('2026-12-24')).toContain('24');
    expect(formatPeriodLabel('monthly', { startDate: '2026-12-01', endDate: '2026-12-31' })).toBe(
      'Desember 2026',
    );
    const weekly = formatPeriodLabel('weekly', { startDate: '2026-12-21', endDate: '2026-12-27' });
    expect(weekly).toContain('21');
    expect(weekly).toContain('27');
    expect(weekly).toContain('–');
    expect(
      formatPeriodLabel('daily', { startDate: '2026-12-24', endDate: '2026-12-24' }),
    ).toContain('24');
  });

  it('labels today and yesterday relatively', () => {
    const now = new Date(2026, 11, 24, 10);
    expect(formatRelativeDateKey('2026-12-24', now)).toBe('Hari ini');
    expect(formatRelativeDateKey('2026-12-23', now)).toBe('Kemarin');
    expect(formatRelativeDateKey('2026-12-20', now)).toContain('20');
  });
});
