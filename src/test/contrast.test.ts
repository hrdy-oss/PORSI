import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const tokensCss = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

const darkCss = tokensCss.slice(tokensCss.indexOf(":root[data-theme='dark']"));

function darkToken(name: string): string {
  const match = darkCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`Token gelap --${name} tidak ditemukan di tokens.css`);
  return match[1];
}

function token(name: string): string {
  const match = tokensCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`Token --${name} tidak ditemukan di tokens.css`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/\w\w/g)!
    .map((part) => Number.parseInt(part, 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

const TEXT_PAIRS: Array<[string, string, string]> = [
  ['text-primary', 'bg', '--'],
  ['text-primary', 'surface', '--'],
  ['text-secondary', 'surface', '--'],
  ['text-secondary-strong', 'bg', '--'],
  ['text-secondary-strong', 'surface', '--'],
  ['primary', 'bg', '--'],
  ['primary-strong', 'primary-soft', '--'],
  ['wants-strong', 'wants-soft', '--'],
  ['savings-strong', 'savings-soft', '--'],
  ['danger-strong', 'danger-soft', '--'],
  ['wants-strong', 'surface', '--'],
  ['savings-strong', 'surface', '--'],
  ['danger-strong', 'surface', '--'],
];

describe('warna token memenuhi kontras WCAG AA (4.5:1) untuk teks', () => {
  it.each(TEXT_PAIRS)('%s di atas %s', (foreground, background) => {
    expect(contrast(token(foreground), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('teks putih di atas tombol utama dan destruktif', () => {
    expect(contrast('#ffffff', token('primary'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', token('primary-strong'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', token('danger-strong'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('mode gelap memenuhi kontras WCAG AA', () => {
  it.each(TEXT_PAIRS.filter(([foreground]) => foreground !== 'primary'))(
    '%s di atas %s',
    (foreground, background) => {
      expect(contrast(darkToken(foreground), darkToken(background))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('ikon utama di atas latar (3:1) dan teks putih di atas isian solid', () => {
    expect(contrast(darkToken('primary'), darkToken('bg'))).toBeGreaterThanOrEqual(3);
    expect(contrast('#ffffff', darkToken('primary'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', darkToken('primary-hover'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', darkToken('danger-solid'))).toBeGreaterThanOrEqual(4.5);
  });

  it('ikon tab bar terbaca di kedua tema', () => {
    for (const read of [token, darkToken]) {
      expect(contrast(read('nav-icon'), read('nav-bg'))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(read('nav-indicator-icon'), read('nav-indicator'))).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrast(read('nav-indicator'), read('nav-bg'))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
