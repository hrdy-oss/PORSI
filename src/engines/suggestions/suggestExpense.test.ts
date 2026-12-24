import { describe, expect, it } from 'vitest';
import { suggestExpense } from '@/engines/suggestions/suggestExpense';
import { buildDefaultCategories } from '@/db/defaults';

const categories = buildDefaultCategories('2026-01-01T00:00:00.000Z');

describe('suggestExpense', () => {
  it('suggests the PRD student examples deterministically and resolves real category ids', () => {
    expect(suggestExpense('Makan siang sekolah', 'student', categories)).toEqual({
      kind: 'suggestion',
      target: {
        allocation: 'needs',
        categoryId: 'cat:student:needs:makan-sekolah',
        categoryName: 'Makan sekolah',
      },
      matchedKeyword: 'makan siang sekolah',
    });

    expect(suggestExpense('Ongkos sekolah', 'student', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'needs', categoryId: 'cat:student:needs:transportasi' },
    });

    expect(suggestExpense('Buku pelajaran', 'student', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'needs', categoryId: 'cat:student:needs:pendidikan' },
    });

    expect(suggestExpense('Nongkrong', 'student', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'wants', categoryId: 'cat:student:wants:nongkrong' },
    });

    expect(suggestExpense('Top up game', 'student', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'wants', categoryId: 'cat:student:wants:gaming' },
    });
  });

  it('uses income-mode rules and categories for the same engine', () => {
    expect(suggestExpense('Belanja dapur mingguan', 'income', categories)).toMatchObject({
      kind: 'suggestion',
      target: {
        allocation: 'needs',
        categoryId: 'cat:income:needs:belanja-bahan-makanan',
      },
    });
    expect(suggestExpense('Makan siang di kantor', 'income', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'wants', categoryId: 'cat:income:wants:makan-di-luar' },
    });
    expect(suggestExpense('Bayar listrik', 'income', categories)).toMatchObject({
      kind: 'suggestion',
      target: { allocation: 'needs', categoryId: 'cat:income:needs:utilitas' },
    });
  });

  it('is case and punctuation insensitive and assumes optional confirmation', () => {
    const a = suggestExpense('  TOP-UP GAME!!!  ', 'student', categories);
    const b = suggestExpense('top up game', 'student', categories);
    expect(a).toEqual(b);
    expect(a.kind).toBe('suggestion');
  });

  it('returns none for empty or unmatched descriptions', () => {
    expect(suggestExpense('', 'student', categories)).toEqual({ kind: 'none' });
    expect(suggestExpense('   ', 'student', categories)).toEqual({ kind: 'none' });
    expect(suggestExpense('Sesuatu yang tidak dikenal', 'student', categories)).toEqual({
      kind: 'none',
    });
  });

  it('returns ambiguous instead of guessing when the description matches conflicting targets', () => {
    const result = suggestExpense('Beli buku pelajaran lalu top up game', 'student', categories);
    expect(result.kind).toBe('ambiguous');
    if (result.kind !== 'ambiguous') return;
    expect(result.targets).toEqual([
      {
        allocation: 'needs',
        categoryId: 'cat:student:needs:pendidikan',
        categoryName: 'Pendidikan',
      },
      {
        allocation: 'wants',
        categoryId: 'cat:student:wants:gaming',
        categoryName: 'Gaming',
      },
    ]);
  });

  it('treats "jajan di kantin" as ambiguous between needs and wants', () => {
    const result = suggestExpense('Jajan di kantin', 'student', categories);
    expect(result.kind).toBe('ambiguous');
  });

  it('still suggests an allocation when the category row is missing from the catalog', () => {
    const result = suggestExpense('Top up game', 'student', []);
    expect(result).toEqual({
      kind: 'suggestion',
      target: { allocation: 'wants' },
      matchedKeyword: 'top up game',
    });
  });
});
