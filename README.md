# Porsi

Catatan keuangan pribadi dengan alokasi tetap **50% kebutuhan / 30% keinginan / 20% tabungan**.
Local-first, offline-capable, dan tanpa login. Spesifikasi lengkap ada di `PORSI_Master_PRD.md`
(v1.0).

## Status

- [x] **Phase 0 — Discovery & foundation**: Vite + React + TypeScript strict, Tailwind v4, ESLint, Prettier, Vitest, routing dasar.
- [x] **Phase 1 — Design system & application shell**: token, tipografi, primitif UI, navigasi mobile & desktop, quick-add sheet, dukungan reduced-motion.
- [x] **Phase 2 — Onboarding & mode keuangan**: onboarding 9 langkah (mode pelajar/berpenghasilan, penjelasan 50/30/20 tetap, periode harian/mingguan/bulanan/kustom, saldo kas awal opsional, pemasukan pertama opsional, target tabungan opsional, pengingat), gerbang rute, dan ganti mode dari Profil tanpa menghapus riwayat.
- [x] **Phase 3 — Database lokal (Dexie) & repository**: skema v1 untuk seluruh tabel PRD §9, seed katalog default idempoten, repository + service, indeks unik `incomeTransactionId`, soft delete, transaksi onboarding atomik, persistensi setelah reload.
- [x] **Awal Phase 5–6 (ditarik maju agar Beranda jujur)**: engine alokasi 50/30/20 deterministik, engine status anggaran, ringkasan Beranda dari data tersimpan. Form transaksi, setoran tabungan, dan fase lain belum ada.
- [ ] Phase 4–13 lainnya — lihat PRD §17.

Halaman yang sudah berfungsi: Onboarding (`/onboarding`), Beranda dengan ringkasan nyata, Profil
dengan ganti mode. Transaksi, Anggaran, dan Pengaturan lain masih berupa kerangka dengan placeholder
jujur tanpa data keuangan palsu.

## Perintah

```bash
npm install
npm run dev          # server pengembangan
npm run build        # typecheck + build produksi ke dist/
npm run preview      # menyajikan hasil build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run format       # prettier --write .
npm run format:check # prettier --check .
npm test             # vitest run
```

## Stack

| Lapisan            | Pilihan                                            | Catatan                                                   |
| ------------------ | -------------------------------------------------- | --------------------------------------------------------- |
| Framework          | React 19 + Vite 8                                  |                                                           |
| Bahasa             | TypeScript 6 (strict, `noUncheckedIndexedAccess`)  |                                                           |
| Styling            | Tailwind CSS v4 (`@tailwindcss/vite`) + token CSS  | Token PRD §5.2 di `src/styles/tokens.css`                 |
| Primitif aksesibel | Radix Dialog                                       | Sheet responsif: bottom sheet (mobile) / dialog (desktop) |
| Ikon               | Lucide React                                       |                                                           |
| Routing            | React Router 8                                     | `createBrowserRouter`, state quick-add di URL (`?aksi=`)  |
| Font               | Manrope Variable (heading) + Inter Variable (body) | Di-bundel via `@fontsource-variable`, siap offline        |
| Database lokal     | Dexie (IndexedDB)                                  | Hanya diimpor oleh `src/db/*`                             |
| Validasi           | Zod                                                | Di service, bersama validasi langkah onboarding           |
| Tes                | Vitest + Testing Library + jsdom + fake-indexeddb  | `src/test/architecture.test.ts` menjaga batas lapisan     |
| Lint/format        | ESLint 10 (flat config) + Prettier 3               |                                                           |

Dependensi yang belum dipasang sengaja ditunda sampai fasenya dibutuhkan (RHF, Motion, Recharts,
Zustand, vite-plugin-pwa, Playwright).

## Struktur

```text
src/
  app/
    layouts/AppStatusScreens.tsx
    providers/                 AppProvider + appDataContext (status, profil, aksi onboarding/mode)
    router/                    routes, AppRoot, guards (RequireOnboarding, OnboardingGate)
    services/bootstrap.ts
  components/
    brand/Logo.tsx
    layout/PageHeader.tsx
    navigation/                AppShell, Sidebar, BottomNav, QuickAddSheet, navItems, shellContext
    ui/                        Button, IconButton, Card, Badge, Progress, Input, Select, RupiahInput, Switch, ChoiceCard, Sheet
  db/                          schema.ts (Dexie), database.ts, defaults.ts (katalog seed)
  engines/                     allocation/allocateIncome.ts, budget/budget.ts (murni, tanpa DB)
  features/
    onboarding/                halaman 9 langkah, draft, validasi, service, schema Zod
    dashboard/                 DashboardPage + dashboardService (ringkasan turunan)
    settings/                  ProfilePage + settingsService (ganti mode) + catalogService
    income/incomeService.ts    pemasukan + alokasi tunggal
    transactions/ budget/ not-found/
  repositories/                akses IndexedDB per entitas (satu-satunya pemakai db + Dexie)
  hooks/useDocumentTitle.ts
  lib/                         cn.ts, currency.ts, dates.ts
  styles/                      tokens.css, globals.css
  test/                        setup.ts, fixtures.ts, contrast.test.ts, architecture.test.ts
  types/domain.ts              tipe domain sesuai PRD §9
```

Alur data: UI → service fitur → engine murni → repository → IndexedDB. Presentasi tidak pernah
mengimpor `src/db` atau `src/repositories` (dijaga tes arsitektur).

## Keputusan arsitektur (Phase 0–3)

1. **Token dulu, bukan nilai acak.** Semua warna, radius, durasi, dan skala z-index berasal dari
   `src/styles/tokens.css` lalu dipetakan ke utilitas Tailwind lewat `@theme inline`.
2. **Warna teks aksesibel.** Token dasar PRD dipertahankan. Karena `wants`, `savings`, `danger`,
   dan `text-secondary` tidak mencapai 4,5:1 di atas latar terang, ditambahkan varian `*-strong`
   untuk teks/ikon di atas `background`, `surface`, dan `*-soft`. Rasio diverifikasi oleh
   `src/test/contrast.test.ts` (semua ≥ 4,5:1).
3. **Tidak ada data keuangan palsu.** Halaman hanya menampilkan keadaan kosong, penjelasan
   statis, dan status jujur bahwa formulir akan hadir di tahap berikutnya.
4. **Quick-add memakai URL.** Pilihan di sheet menavigasi ke `/transaksi?aksi=pemasukan`,
   `/transaksi?aksi=pengeluaran`, atau `/anggaran?aksi=setor-tabungan` — siap dibaca form asli
   nanti dan ramah refresh/Back.
5. **Aksesibilitas sejak awal.** Skip link, heading semantik, `aria-current` dari `NavLink`,
   target sentuh ≥ 44px, fokus `:focus-visible` 2px, status tidak hanya bergantung pada warna,
   dialog Radix (focus trap + Escape + restore fokus), `prefers-reduced-motion` mematikan
   animasi/transisi.
6. **Fondasi lokal-first.** Font di-bundel, tidak ada permintaan jaringan saat runtime selain
   aset aplikasi sendiri. Service worker & manifest menyusul di Phase 11.
7. **Alokasi deterministik di engine murni.** `allocateIncome` memakai numerasi bulat
   (`amount × persentase`), floor per bucket, lalu sisa rupiah dibagikan ke remainder terbesar
   dengan urutan tetap kebutuhan → keinginan → tabungan. Hasil selalu dijumlahkan ulang dan
   diverifikasi sama persis dengan pemasukan; nominal di atas `MAX_INCOME_AMOUNT` ditolak agar
   perhitungan tetap eksak.
8. **Tabungan rencana ≠ tabungan nyata.** Pemasukan membuat `IncomeAllocation` dengan
   `pendingSavingsAmount = savingsAmount` dan `confirmedSavingsAmount = 0`. Ringkasan Beranda
   memisahkan "Sudah disisihkan" dan "Belum disisihkan"; pengeluaran berlebih tidak pernah
   mengurangi rencana tabungan dan sisa anggaran negatif ditampilkan apa adanya.
9. **Onboarding atomik.** Satu transaksi Dexie menyimpan profil, pengaturan, periode aktif,
   saldo kas awal (opsional), pemasukan pertama + alokasinya (opsional), target tabungan
   (opsional), dan preferensi pengingat. Jika salah satu validasi gagal, tidak ada yang tertulis.
   Saldo kas awal disimpan di tabel terpisah dan tidak masuk hitungan 50/30/20.
10. **Ganti mode = ganti pengalaman.** Katalog kedua mode di-seed idempoten sejak awal; ganti
    mode hanya memperbarui `profile.mode`. Transaksi, alokasi, tujuan, dan label kategori lama
    tidak diubah. Opsi "Pilih" di onboarding dan ganti mode di Profil memakai `Sheet` yang sama.
11. **Tanggal lokal, bukan UTC.** Batas periode dan `localDate` memakai kunci `YYYY-MM-DD` waktu
    lokal; `occurredAt` disimpan sebagai ISO instant (hari ini memakai jam sekarang, tanggal lain
    ditambatkan ke pukul 12.00 lokal). Periode mingguan mulai Senin, bulanan tanggal 1–akhir bulan.
12. **Skema Dexie v1 mencakup seluruh tabel PRD §9** (profil, pengaturan, kategori, sumber
    pemasukan, transaksi, alokasi, periode, tujuan, setoran, penarikan darurat, check-in,
    pengingat, saldo kas awal, meta) agar migrasi berikutnya aditif. Indeks unik
    `&incomeTransactionId` di `allocations` mencegah alokasi ganda.

## Pedoman UI yang dipakai

Konteks `ui-skills` yang diambil lewat `npx ui-skills get raphaelsalaja/defaults` dipakai untuk
default antarmuka: fokus keyboard-only dengan outline, target sentuh, `touch-action: manipulation`,
safe-area, `100dvh`, teks tabular untuk angka, label tombol ikon, status dengan ikon + teks,
`prefers-reduced-motion`, serta transisi yang tidak menghalangi interaksi.

## Catatan kontras (diukur di `contrast.test.ts`)

| Pasangan                          | Rasio |
| --------------------------------- | ----- |
| `text-primary` / `bg`             | 14,1  |
| `text-primary` / `surface`        | 15,3  |
| `text-secondary` / `surface`      | 4,6   |
| `text-secondary-strong` / `bg`    | 6,4   |
| `primary` / `bg`                  | 5,9   |
| `primary-strong` / `primary-soft` | 6,7   |
| `wants-strong` / `wants-soft`     | 5,0   |
| `savings-strong` / `savings-soft` | 5,7   |
| `danger-strong` / `danger-soft`   | 5,6   |
| putih / `primary`                 | 6,4   |
| putih / `danger-strong`           | 6,6   |

Catatan: `text-secondary` (#70776E) hanya dipakai di atas `surface`; di atas `background`
gunakan `text-secondary-strong`.
#   P O R S I  
 