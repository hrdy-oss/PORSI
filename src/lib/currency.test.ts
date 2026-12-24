import { describe, expect, it } from 'vitest';
import { formatNumber, formatRupiah, parseRupiahInput } from '@/lib/currency';

describe('formatRupiah', () => {
  it('formats integer rupiah with Indonesian separators', () => {
    expect(formatRupiah(1_250_000).replace(/\u00a0/g, ' ')).toBe('Rp 1.250.000');
    expect(formatRupiah(0).replace(/\u00a0/g, ' ')).toBe('Rp 0');
    expect(formatRupiah(1_000_001).replace(/\u00a0/g, ' ')).toBe('Rp 1.000.001');
  });

  it('returns a dash for non-finite values', () => {
    expect(formatRupiah(Number.NaN)).toBe('—');
  });
});

describe('formatNumber', () => {
  it('adds thousands separators', () => {
    expect(formatNumber(25_000)).toBe('25.000');
  });
});

describe('parseRupiahInput', () => {
  it('accepts formatted input and returns an integer', () => {
    expect(parseRupiahInput('25.000')).toBe(25_000);
    expect(parseRupiahInput('Rp 1.000.001')).toBe(1_000_001);
  });

  it('returns null for empty or non-numeric input', () => {
    expect(parseRupiahInput('')).toBeNull();
    expect(parseRupiahInput('abc')).toBeNull();
  });
});
