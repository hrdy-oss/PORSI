import type { AllocationBucket, Category, FinancialMode, IncomeSource } from '@/types/domain';

type NamedSlug = readonly [slug: string, name: string];

export const STUDENT_INCOME_SOURCES: readonly NamedSlug[] = [
  ['uang-saku-harian', 'Uang saku harian'],
  ['uang-saku-mingguan', 'Uang saku mingguan'],
  ['uang-saku-bulanan', 'Uang saku bulanan'],
  ['beasiswa', 'Beasiswa'],
  ['uang-hadiah', 'Uang hadiah'],
  ['kerja-paruh-waktu', 'Kerja paruh waktu'],
  ['freelance', 'Pemasukan freelance'],
  ['lainnya', 'Pemasukan lain'],
];

export const INCOME_INCOME_SOURCES: readonly NamedSlug[] = [
  ['gaji', 'Gaji'],
  ['upah-mingguan', 'Upah mingguan'],
  ['pembayaran-freelance', 'Pembayaran freelance'],
  ['penghasilan-usaha', 'Penghasilan usaha'],
  ['komisi', 'Komisi'],
  ['penghasilan-sampingan', 'Penghasilan sampingan'],
  ['bonus', 'Bonus'],
  ['lainnya', 'Pemasukan lain'],
];

export const STUDENT_NEEDS_CATEGORIES: readonly NamedSlug[] = [
  ['makan-sekolah', 'Makan sekolah'],
  ['transportasi', 'Transportasi'],
  ['perlengkapan-sekolah', 'Perlengkapan sekolah'],
  ['pendidikan', 'Pendidikan'],
  ['internet-belajar', 'Internet/data untuk belajar'],
  ['kegiatan-sekolah', 'Kegiatan sekolah wajib'],
  ['kebutuhan-pribadi', 'Kebutuhan pribadi'],
  ['kesehatan', 'Kesehatan'],
];

export const STUDENT_WANTS_CATEGORIES: readonly NamedSlug[] = [
  ['jajan-tambahan', 'Jajan tambahan'],
  ['nongkrong', 'Nongkrong'],
  ['gaming', 'Gaming'],
  ['hiburan', 'Hiburan'],
  ['hobi', 'Hobi'],
  ['aksesori', 'Aksesori'],
  ['belanja-opsional', 'Belanja opsional'],
  ['langganan-opsional', 'Langganan opsional'],
];

export const INCOME_NEEDS_CATEGORIES: readonly NamedSlug[] = [
  ['belanja-bahan-makanan', 'Belanja bahan makanan'],
  ['transportasi', 'Transportasi'],
  ['utilitas', 'Utilitas'],
  ['sewa', 'Sewa/tempat tinggal'],
  ['internet', 'Internet'],
  ['kesehatan', 'Kesehatan'],
  ['pendidikan', 'Pendidikan'],
  ['kebutuhan-keluarga', 'Kebutuhan keluarga wajib'],
  ['kebutuhan-kerja', 'Kebutuhan kerja wajib'],
  ['tagihan', 'Tagihan'],
];

export const INCOME_WANTS_CATEGORIES: readonly NamedSlug[] = [
  ['makan-di-luar', 'Makan di luar'],
  ['hiburan', 'Hiburan'],
  ['belanja', 'Belanja'],
  ['hobi', 'Hobi'],
  ['perjalanan', 'Perjalanan'],
  ['gaming', 'Gaming'],
  ['langganan-opsional', 'Langganan opsional'],
  ['gaya-hidup', 'Pembelian gaya hidup'],
];

const CATEGORY_PRESETS: Array<{
  mode: FinancialMode;
  allocation: AllocationBucket;
  entries: readonly NamedSlug[];
}> = [
  { mode: 'student', allocation: 'needs', entries: STUDENT_NEEDS_CATEGORIES },
  { mode: 'student', allocation: 'wants', entries: STUDENT_WANTS_CATEGORIES },
  { mode: 'income', allocation: 'needs', entries: INCOME_NEEDS_CATEGORIES },
  { mode: 'income', allocation: 'wants', entries: INCOME_WANTS_CATEGORIES },
];

export function categoryId(mode: FinancialMode, allocation: AllocationBucket, slug: string) {
  return `cat:${mode}:${allocation}:${slug}`;
}

export function incomeSourceId(mode: FinancialMode, slug: string) {
  return `src:${mode}:${slug}`;
}

export function buildDefaultCategories(timestamp: string): Category[] {
  return CATEGORY_PRESETS.flatMap(({ mode, allocation, entries }) =>
    entries.map(([slug, name]) => ({
      id: categoryId(mode, allocation, slug),
      slug,
      name,
      allocation,
      mode,
      isDefault: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    })),
  );
}

export function buildDefaultIncomeSources(timestamp: string): IncomeSource[] {
  const presets: Array<{ mode: FinancialMode; entries: readonly NamedSlug[] }> = [
    { mode: 'student', entries: STUDENT_INCOME_SOURCES },
    { mode: 'income', entries: INCOME_INCOME_SOURCES },
  ];

  return presets.flatMap(({ mode, entries }) =>
    entries.map(([slug, name]) => ({
      id: incomeSourceId(mode, slug),
      slug,
      name,
      mode,
      isDefault: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    })),
  );
}
