import type { AllocationBucket, Category, FinancialMode } from '@/types/domain';

export interface SuggestionTarget {
  allocation: AllocationBucket;
  categoryId?: string;
  categoryName?: string;
}

export type ExpenseSuggestion =
  | { kind: 'none' }
  | { kind: 'suggestion'; target: SuggestionTarget; matchedKeyword: string }
  | { kind: 'ambiguous'; targets: SuggestionTarget[] };

interface SuggestionRule {
  allocation: AllocationBucket;
  slug: string;
  keywords: readonly string[];
}

/**
 * Deterministic, keyword-based rules translated from PRD §7.4 examples.
 * These are suggestions only: the user always confirms the final allocation
 * and category. Order is fixed so the same description always gives the same result.
 */
const STUDENT_RULES: readonly SuggestionRule[] = [
  {
    allocation: 'needs',
    slug: 'makan-sekolah',
    keywords: ['makan sekolah', 'makan siang sekolah', 'kantin', 'bekal'],
  },
  {
    allocation: 'needs',
    slug: 'transportasi',
    keywords: [
      'ongkos',
      'angkot',
      'bus',
      'ojek',
      'bensin',
      'transportasi',
      'parkir',
      'kereta',
      'krl',
    ],
  },
  {
    allocation: 'needs',
    slug: 'perlengkapan-sekolah',
    keywords: ['alat tulis', 'buku tulis', 'seragam', 'tas sekolah', 'perlengkapan sekolah'],
  },
  {
    allocation: 'needs',
    slug: 'pendidikan',
    keywords: ['buku pelajaran', 'les', 'kursus', 'spp', 'fotokopi', 'modul', 'ujian'],
  },
  {
    allocation: 'needs',
    slug: 'internet-belajar',
    keywords: ['paket data', 'kuota', 'internet', 'wifi'],
  },
  {
    allocation: 'needs',
    slug: 'kegiatan-sekolah',
    keywords: ['study tour', 'ekstrakurikuler', 'ekskul', 'iuran sekolah', 'kegiatan sekolah'],
  },
  {
    allocation: 'needs',
    slug: 'kebutuhan-pribadi',
    keywords: ['sabun', 'sampo', 'pasta gigi', 'potong rambut', 'keperluan pribadi'],
  },
  {
    allocation: 'needs',
    slug: 'kesehatan',
    keywords: ['obat', 'dokter', 'apotek', 'vitamin', 'rumah sakit', 'klinik'],
  },
  {
    allocation: 'wants',
    slug: 'jajan-tambahan',
    keywords: ['jajan', 'snack', 'camilan', 'es krim', 'boba'],
  },
  {
    allocation: 'wants',
    slug: 'nongkrong',
    keywords: ['nongkrong', 'kafe', 'cafe', 'kopi'],
  },
  {
    allocation: 'wants',
    slug: 'gaming',
    keywords: ['top up game', 'top up', 'gaming', 'voucher game', 'diamond', 'game'],
  },
  {
    allocation: 'wants',
    slug: 'hiburan',
    keywords: ['nonton', 'bioskop', 'film', 'konser', 'karaoke', 'hiburan'],
  },
  {
    allocation: 'wants',
    slug: 'hobi',
    keywords: ['hobi', 'komik', 'mainan', 'koleksi'],
  },
  {
    allocation: 'wants',
    slug: 'aksesori',
    keywords: ['aksesori', 'gelang', 'kalung', 'casing'],
  },
  {
    allocation: 'wants',
    slug: 'belanja-opsional',
    keywords: ['belanja', 'baju', 'sepatu'],
  },
  {
    allocation: 'wants',
    slug: 'langganan-opsional',
    keywords: ['langganan', 'spotify', 'netflix', 'aplikasi'],
  },
];

const INCOME_RULES: readonly SuggestionRule[] = [
  {
    allocation: 'needs',
    slug: 'belanja-bahan-makanan',
    keywords: [
      'belanja dapur',
      'bahan makanan',
      'sayur',
      'beras',
      'telur',
      'daging',
      'ayam',
      'pasar',
      'supermarket',
      'indomaret',
      'alfamart',
      'groceries',
    ],
  },
  {
    allocation: 'needs',
    slug: 'transportasi',
    keywords: ['bensin', 'ojek', 'transportasi', 'parkir', 'tol', 'krl', 'bus', 'kereta', 'bbm'],
  },
  {
    allocation: 'needs',
    slug: 'utilitas',
    keywords: ['listrik', 'pdam', 'pln', 'token listrik', 'air', 'gas'],
  },
  {
    allocation: 'needs',
    slug: 'sewa',
    keywords: ['sewa', 'kos', 'kontrakan', 'kpr', 'cicilan rumah'],
  },
  {
    allocation: 'needs',
    slug: 'internet',
    keywords: ['internet', 'wifi', 'indihome', 'paket data', 'kuota'],
  },
  {
    allocation: 'needs',
    slug: 'kesehatan',
    keywords: ['obat', 'dokter', 'apotek', 'vitamin', 'rumah sakit', 'klinik', 'bpjs'],
  },
  {
    allocation: 'needs',
    slug: 'pendidikan',
    keywords: ['buku pelajaran', 'spp', 'les', 'kursus', 'sekolah anak', 'kuliah', 'pendidikan'],
  },
  {
    allocation: 'needs',
    slug: 'kebutuhan-keluarga',
    keywords: ['kebutuhan keluarga', 'susu anak', 'popok', 'kebutuhan anak'],
  },
  {
    allocation: 'needs',
    slug: 'kebutuhan-kerja',
    keywords: ['kebutuhan kerja', 'peralatan kerja', 'seragam kerja', 'transport kerja'],
  },
  {
    allocation: 'needs',
    slug: 'tagihan',
    keywords: ['tagihan', 'iuran', 'pajak', 'asuransi', 'cicilan', 'kartu kredit'],
  },
  {
    allocation: 'wants',
    slug: 'makan-di-luar',
    keywords: [
      'makan di luar',
      'restoran',
      'resto',
      'kafe',
      'cafe',
      'ngopi',
      'kopi',
      'gofood',
      'grab food',
      'makan malam',
      'makan siang',
    ],
  },
  {
    allocation: 'wants',
    slug: 'hiburan',
    keywords: ['nonton', 'bioskop', 'film', 'konser', 'karaoke', 'hiburan'],
  },
  {
    allocation: 'wants',
    slug: 'belanja',
    keywords: [
      'belanja baju',
      'belanja online',
      'belanja barang',
      'baju',
      'sepatu',
      'tas',
      'elektronik',
    ],
  },
  {
    allocation: 'wants',
    slug: 'hobi',
    keywords: ['hobi', 'komik', 'mainan', 'koleksi'],
  },
  {
    allocation: 'wants',
    slug: 'perjalanan',
    keywords: ['liburan', 'jalan-jalan', 'hotel', 'tiket pesawat', 'wisata', 'staycation'],
  },
  {
    allocation: 'wants',
    slug: 'gaming',
    keywords: ['top up game', 'top up', 'gaming', 'voucher game', 'diamond', 'game'],
  },
  {
    allocation: 'wants',
    slug: 'langganan-opsional',
    keywords: ['langganan', 'spotify', 'netflix', 'aplikasi'],
  },
  {
    allocation: 'wants',
    slug: 'gaya-hidup',
    keywords: ['gaya hidup', 'perawatan', 'skincare', 'fitness', 'gym', 'salon', 'spa'],
  },
];

function normalizeDescription(description: string): string {
  return description
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsPhrase(normalized: string, keyword: string): boolean {
  return ` ${normalized} `.includes(` ${keyword} `);
}

function resolveTarget(
  mode: FinancialMode,
  categories: readonly Category[],
  allocation: AllocationBucket,
  slug: string,
): SuggestionTarget {
  const category = categories.find(
    (item) => item.mode === mode && item.allocation === allocation && item.slug === slug,
  );
  if (!category) return { allocation };
  return { allocation, categoryId: category.id, categoryName: category.name };
}

/**
 * Suggests an expense allocation/category from the description.
 * - No keyword match → none.
 * - Exactly one distinct target → suggestion (optional, user must confirm).
 * - Several distinct targets → ambiguous (no auto-suggestion; user chooses).
 */
export function suggestExpense(
  description: string,
  mode: FinancialMode,
  categories: readonly Category[],
): ExpenseSuggestion {
  const normalized = normalizeDescription(description);
  if (!normalized) return { kind: 'none' };

  const rules = mode === 'student' ? STUDENT_RULES : INCOME_RULES;
  const matches = new Map<
    string,
    { allocation: AllocationBucket; slug: string; keyword: string }
  >();

  for (const rule of rules) {
    const keyword = rule.keywords.find((item) => containsPhrase(normalized, item));
    if (!keyword) continue;
    const key = `${rule.allocation}:${rule.slug}`;
    if (!matches.has(key)) {
      matches.set(key, { allocation: rule.allocation, slug: rule.slug, keyword });
    }
  }

  if (matches.size === 0) return { kind: 'none' };

  if (matches.size > 1) {
    const targets = [...matches.values()].map((match) =>
      resolveTarget(mode, categories, match.allocation, match.slug),
    );
    return { kind: 'ambiguous', targets };
  }

  const only = [...matches.values()][0]!;
  return {
    kind: 'suggestion',
    target: resolveTarget(mode, categories, only.allocation, only.slug),
    matchedKeyword: only.keyword,
  };
}
