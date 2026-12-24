import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const sourceFiles = walk(SRC)
  .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.(ts|tsx)$/.test(file))
  .map((file) => ({
    abs: file,
    rel: relative(SRC, file).split(sep).join('/'),
    text: readFileSync(file, 'utf8'),
  }));

describe('architecture boundaries', () => {
  it('keeps presentation files away from the database and repository layer', () => {
    const presentation = sourceFiles.filter(
      (file) =>
        file.rel.endsWith('.tsx') ||
        file.rel.startsWith('components/') ||
        file.rel.startsWith('hooks/'),
    );
    expect(presentation.length).toBeGreaterThan(10);

    const offenders = presentation.filter((file) =>
      /from\s+['"](@\/db|@\/repositories|dexie)/.test(file.text),
    );
    expect(offenders.map((file) => file.rel)).toEqual([]);
  });

  it('keeps pure engines free of UI, database, and feature imports', () => {
    const engines = sourceFiles.filter((file) => file.rel.startsWith('engines/'));
    expect(engines.length).toBeGreaterThan(0);

    const forbidden =
      /from\s+['"](react|react-router|dexie|@\/db|@\/repositories|@\/features|@\/components|@\/app)/;
    const offenders = engines.filter((file) => forbidden.test(file.text));
    expect(offenders.map((file) => file.rel)).toEqual([]);
  });

  it('only the database layer imports Dexie', () => {
    const offenders = sourceFiles.filter(
      (file) => !file.rel.startsWith('db/') && /from\s+['"]dexie['"]/.test(file.text),
    );
    expect(offenders.map((file) => file.rel)).toEqual([]);
  });

  it('never lets presentation or engines hardcode the fixed allocation as editable settings', () => {
    // The fixed percentages live in ALLOCATION only; no UI input exposes a range/number control for them.
    const onboardingSteps = sourceFiles.find(
      (file) => file.rel === 'features/onboarding/OnboardingSteps.tsx',
    )?.text;
    expect(onboardingSteps).toBeDefined();
    expect(onboardingSteps).not.toMatch(/type="range"/);
    expect(onboardingSteps).not.toMatch(/persentase.*input/i);
  });
});
