# Porsi

Catatan keuangan pribadi dengan alokasi tetap **50% kebutuhan / 30% keinginan / 20% tabungan**.
Local-first, offline-capable, dan tanpa login. Spesifikasi lengkap ada di `PORSI_Master_PRD.md`
(v1.0).

## Status

- [x] **Phase 0 - Discovery & foundation**: Vite + React + TypeScript strict, Tailwind v4, ESLint,
      Prettier, Vitest, routing dasar.
- [x] **Phase 1 - Design system & application shell**: token, tipografi, primitif UI, navigasi
      mobile & desktop, quick-add sheet, dukungan reduced-motion.
- [x] **Phase 2 - Onboarding & mode keuangan**: onboarding 9 langkah (mode pelajar/berpenghasilan,
      penjelasan 50/30/20 tetap, periode harian/mingguan/bulanan/kustom, saldo kas awal opsional,
      pemasukan pertama opsional, target tabungan opsional, pengingat), gerbang rute, dan ganti
      mode dari Profil tanpa menghapus riwayat.
- [x] **Phase 3 - Database lokal (Dexie) & repository**: skema v1 untuk seluruh tabel PRD §9, seed
      katalog default idempoten, repository + service, indeks unik `incomeTransactionId`, soft
      delete, transaksi onboarding atomik, persistensi setelah reload.
- [x] **Phase 4 - Pencatatan & pengelolaan transaksi**: form pemasukan dan pengeluaran dengan
      validasi Zod berbahasa Indonesia, keterangan wajib, saran kategori opsional yang
      deterministik, pratinjau 50/30/20 langsung, riwayat dengan pencarian & filter, detail
      transaksi, ubah, hapus dengan konfirmasi + "Urungkan", quick-add yang kembali ke halaman
      asal, dan pengamanan pengiriman ganda.
- [x] **Awal Phase 5-6 (ditarik maju agar Beranda jujur)**: engine alokasi 50/30/20 deterministik,
      engine status anggaran, ringkasan Beranda dari data tersimpan.
- [ ] Phase 5-13 lainnya - lihat PRD §17.

Halaman yang sudah berfungsi: Onboarding (`/onboarding`), Beranda dengan ringkasan nyata dan
tautan ke riwayat, Transaksi (riwayat, cari/filter, detail, tambah/ubah/hapus pemasukan &
pengeluaran), Profil dengan ganti mode. Anggaran dan Pengaturan lain masih berupa kerangka dengan
placeholder jujur tanpa data keuangan palsu; setoran tabungan menyusul di Phase 7.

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

## Instal di ponsel (PWA)

Build produksi sudah menyertakan web app manifest dan service worker. Deploy folder `dist/` ke
hosting HTTPS (atau jalankan `npm run preview` untuk pratinjau lokal). Setelah situs dibuka:

- **Android (Chrome):** buka menu browser lalu pilih **Install app** atau **Tambahkan ke layar utama**.
- **iPhone/iPad (Safari):** tekan tombol **Bagikan**, lalu pilih **Tambahkan ke Layar Utama**.

PWA memerlukan HTTPS saat diakses dari perangkat; pengecualian hanya untuk `localhost` di perangkat
yang sama. Data transaksi tetap tersimpan lokal di IndexedDB perangkat dan tidak disinkronkan.

## Stack

| Lapisan            | Pilihan                                            | Catatan                                                             |
| ------------------ | -------------------------------------------------- | ------------------------------------------------------------------- |
| Framework          | React 19 + Vite 8                                  |                                                                     |
| Bahasa             | TypeScript 6 (strict, `noUncheckedIndexedAccess`)  |                                                                     |
| Styling            | Tailwind CSS v4 (`@tailwindcss/vite`) + token CSS  | Token PRD §5.2 di `src/styles/tokens.css`                           |
| Primitif aksesibel | Radix Dialog                                       | Sheet responsif: bottom sheet (mobile) / dialog (desktop)           |
| Ikon               | Lucide React                                       |                                                                     |
| Routing            | React Router 8                                     | URL menyimpan state sheet transaksi (`?aksi=`, `?ubah=`, `?lihat=`) |
| Font               | Manrope Variable (heading) + Inter Variable (body) | Di-bundel via `@fontsource-variable`, siap offline                  |
| Database lokal     | Dexie (IndexedDB)                                  | Hanya diimpor oleh `src/db/*` dan `src/repositories/*`              |
| Validasi           | Zod                                                | Skema di service; form memvalidasi draf lalu service memarse ulang  |
| Tes                | Vitest + Testing Library + jsdom + fake-indexeddb  | `src/test/architecture.test.ts` menjaga batas lapisan               |
| Lint/format        | ESLint 10 (flat config) + Prettier 3               |                                                                     |

Dependensi yang belum dipasang sengaja ditunda sampai fasenya membutuhkannya (React Hook Form,
Motion, Recharts, Zustand, Playwright). PWA memakai `vite-plugin-pwa`. Form transaksi saat ini
memakai controlled state + Zod, mengikuti pola onboarding, karena belum ada kebutuhan nyata untuk RHF.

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
  engines/                     allocation/allocateIncome.ts, budget/budget.ts, suggestions/suggestExpense.ts
  features/
    onboarding/                halaman 9 langkah, draft, validasi, service, schema Zod
    dashboard/                 DashboardPage + dashboardService (ringkasan turunan)
    settings/                  ProfilePage + settingsService (ganti mode) + catalogService
    income/incomeService.ts    pemasukan + alokasi tunggal
    transactions/              TransactionsPage, TransactionHistory, TransactionFormSheet,
                               TransactionDetailSheet, FlashBanner, transactionService,
                               historyFilters, labels + tes unit
    budget/ not-found/         kerangka jujur untuk fase berikutnya
  repositories/                akses IndexedDB per entitas (satu-satunya pemakai db + Dexie)
  hooks/useDocumentTitle.ts
  lib/                         cn.ts, currency.ts, dates.ts, dataVersion.ts, flash.ts
  styles/                      tokens.css, globals.css
  test/                        setup.ts, fixtures.ts, contrast.test.ts, architecture.test.ts
  types/domain.ts              tipe domain sesuai PRD §9
```

Alur data: UI → service fitur → engine murni → repository → IndexedDB. Presentasi tidak pernah
mengimpor `src/db` atau `src/repositories` (dijaga tes arsitektur); engine tidak mengimpor DB
maupun UI.

## Keputusan arsitektur (Phase 0-4)

1. **Token dulu, bukan nilai acak.** Semua warna, radius, durasi, dan skala z-index berasal dari
   `src/styles/tokens.css` lalu dipetakan ke utilitas Tailwind lewat `@theme inline`.
2. **Warna teks aksesibel.** Token dasar PRD dipertahankan. Karena `wants`, `savings`, `danger`,
   dan `text-secondary` tidak mencapai 4,5:1 di atas latar terang, ditambahkan varian `*-strong`
   untuk teks/ikon di atas `background`, `surface`, dan `*-soft`. Rasio diverifikasi oleh
   `src/test/contrast.test.ts` (semua ≥ 4,5:1).
3. **Tidak ada data keuangan palsu.** Halaman yang belum berfungsi hanya menampilkan keadaan
   kosong dan penjelasan statis yang jujur.
4. **Quick-add memakai URL.** Pilihan di sheet menavigasi ke `/transaksi?aksi=pemasukan`,
   `/transaksi?aksi=pengeluaran`, atau `/anggaran?aksi=setor-tabungan` (masih placeholder), ramah
   refresh/Back, dan membawa `state.from` agar form bisa kembali ke halaman asal.
5. **Aksesibilitas sejak awal.** Skip link, heading semantik, `aria-current` dari `NavLink`, target
   sentuh ≥ 44px, fokus `:focus-visible` 2px, status tidak hanya bergantung pada warna, dialog
   Radix (focus trap + Escape + restore fokus), `prefers-reduced-motion` mematikan animasi.
6. **Fondasi lokal-first.** Font di-bundel, tidak ada permintaan jaringan saat runtime selain aset
   aplikasi sendiri. Manifest dan service worker memakai `vite-plugin-pwa`; cache precache aset
   build memungkinkan shell aplikasi dibuka lagi saat offline.
7. **Alokasi deterministik di engine murni.** `allocateIncome` memakai numerasi bulat
   (`amount x persentase`), floor per bucket, lalu sisa rupiah dibagikan ke remainder terbesar
   dengan urutan tetap kebutuhan → keinginan → tabungan. Hasil selalu dijumlahkan ulang dan
   diverifikasi sama persis dengan pemasukan; nominal di atas `MAX_INCOME_AMOUNT` ditolak agar
   perhitungan tetap eksak.
8. **Tabungan rencana ≠ tabungan nyata.** Pemasukan membuat `IncomeAllocation` dengan
   `pendingSavingsAmount = savingsAmount` dan `confirmedSavingsAmount = 0`. Ringkasan Beranda
   memisahkan "Sudah disisihkan" dan "Belum disisihkan"; pengeluaran berlebih tidak pernah
   mengurangi rencana tabungan dan sisa anggaran negatif ditampilkan apa adanya.
9. **Onboarding atomik.** Satu transaksi Dexie menyimpan profil, pengaturan, periode aktif, saldo
   kas awal (opsional), pemasukan pertama + alokasinya (opsional), target tabungan (opsional), dan
   preferensi pengingat. Jika salah satu validasi gagal, tidak ada yang tertulis. Saldo kas awal
   disimpan di tabel terpisah dan tidak masuk hitungan 50/30/20.
10. **Ganti mode = ganti pengalaman.** Katalog kedua mode di-seed idempoten sejak awal; ganti mode
    hanya memperbarui `profile.mode`. Transaksi, alokasi, tujuan, dan label kategori lama tidak
    diubah.
11. **Tanggal lokal, bukan UTC.** Batas periode dan `localDate` memakai kunci `YYYY-MM-DD` waktu
    lokal; `occurredAt` disimpan sebagai ISO instant (hari ini memakai jam sekarang, tanggal lain
    ditambatkan ke pukul 12.00 lokal). Periode mingguan mulai Senin, bulanan tanggal 1-akhir bulan.
12. **Skema Dexie v1 mencakup seluruh tabel PRD §9** agar migrasi berikutnya aditif. Indeks unik
    `&incomeTransactionId` di `allocations` mencegah alokasi ganda. `Transaction.paymentMethod`
    (opsional) ditambahkan di Phase 4 agar IndexedDB tidak perlu migrasi skema.
13. **Validasi berlapis, pesan Indonesia.** Form memvalidasi draf lewat `parseExpenseDraft` /
    `parseIncomeDraft` (Zod) sebelum menyimpan; service memarse ulang input final sehingga data
    tidak valid tidak pernah mencapai IndexedDB. Pesan per field dalam bahasa Indonesia, error
    tingkat form diumumkan lewat `role="alert"`, dan form memakai `noValidate` agar pesan kita yang
    tampil, bukan bubble bawaan browser.
14. **Saran kategori deterministik dan opsional.** `suggestExpense` adalah engine murni berbasis
    aturan kata kunci per mode (frasa utuh setelah normalisasi huruf kecil/tanda baca). Satu target
    → panel saran dengan tombol "Terapkan saran" yang hanya tampil selama jenis & kategori belum
    dipilih; beberapa target berbeda → status ambigu tanpa menebak; tidak ada target → diam.
    Pengguna selalu bisa mengubah pilihan setelah menerapkan saran.
15. **Alokasi tetap saat ubah/hapus.** Mengubah pemasukan menghitung ulang 50/30/20 dan menulis
    transaksi + alokasi dalam satu transaksi Dexie; `pendingSavingsAmount = savings - confirmed`.
    Ubah ditolak bila tabungan terkonfirmasi melebihi rencana tabungan baru; hapus pemasukan
    ditolak bila ada tabungan terkonfirmasi. Hapus bersifat lunak (`deletedAt`) dan alokasi
    dibiarkan utuh, sehingga "Urungkan" memulihkan data persis seperti semula.
16. **Catatan lama tetap bisa diedit setelah ganti mode.** Opsi kategori/sumber untuk transaksi
    lama menyertakan kategori/sumber aslinya meski berbeda mode, dan service mengizinkan ID lama
    itu dipertahankan; transaksi baru wajib memakai katalog mode aktif. Label di riwayat & detail
    selalu diselesaikan dari ID yang tersimpan, bukan dari mode saat ini.
17. **Sheet berbasis URL, daftar tetap ter-mount.** `/transaksi?aksi=pemasukan|pengeluaran`,
    `/transaksi?ubah=<id>`, dan `/transaksi?lihat=<id>` membuka sheet di atas riwayat; menutup sheet
    mempertahankan posisi gulir dan filter. Setelah mutasi, service memanggil `notifyDataChanged()`;
    Beranda dan riwayat berlangganan `useDataVersion()` sehingga ikut segar. `FlashBanner` global di
    AppShell menampilkan umpan balik lintas navigasi dan tombol "Urungkan" untuk transaksi terhapus
    (hanya di memori, tidak bertahan setelah reload).
18. **Kirim ganda dicegah di sumbernya.** Tombol simpan memakai status loading dan penjaga
    `submittingRef` sinkron, sehingga klik ganda atau Enter berulang sebelum React sempat
    me-render ulang tetap menghasilkan satu catatan.
19. **Filter riwayat murni & lokal.** `historyFilters.ts` memfilter berdasarkan keterangan
    (case-insensitive), jenis, amplop, kategori, dan rentang tanggal lokal inklusif, lalu
    mengelompokkan per tanggal lokal. Riwayat menampilkan 30 baris per halaman ("Tampilkan lebih
    banyak"), membedakan "belum ada transaksi" dari "tidak ada yang cocok", dan mengembalikan
    filter kategori yang sudah tidak ada ke "Semua kategori".

## Pedoman UI yang dipakai

Konteks `ui-skills` yang diambil lewat `npx ui-skills get raphaelsalaja/defaults` dipakai untuk
default antarmuka: fokus keyboard-only dengan outline, target sentuh, `touch-action: manipulation`,
safe-area, `100dvh`, teks tabular untuk angka, label tombol ikon, status dengan ikon + teks,
`prefers-reduced-motion`, serta transisi yang tidak menghalangi interaksi.

## Cakupan tes

- Engine murni: alokasi 50/30/20 (termasuk pembulatan & batas aman), status anggaran, saran
  kategori (contoh PRD, lintas mode, ambiguitas, normalisasi, determinisme), filter & grup riwayat.
- Service: validasi pemasukan/pengeluaran, simpan offline, kategori salah amplop/mode ditolak,
  ubah + kosongkan field opsional, alokasi dihitung ulang atomik, pengaman tabungan terkonfirmasi,
  soft delete + restore, label lama setelah ganti mode, riwayat & detail.
- UI end-to-end (Testing Library + fake-indexeddb): quick-add dari Beranda → validasi → saran →
  simpan ganda tetap satu catatan → Beranda segar + banner; saran ambigu; buat pemasukan dengan
  pratinjau; batal kembali ke asal; riwayat cari/filter/kosong; detail → ubah pemasukan → alokasi
  baru; ubah pengeluaran → hapus dengan konfirmasi → Urungkan; edit transaksi lama setelah ganti
  mode; "Tampilkan lebih banyak"; tautan basi.
- Arsitektur & kontras: batas lapisan (`architecture.test.ts`) dan rasio warna (`contrast.test.ts`).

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

## Keterbatasan yang diketahui

- Setoran tabungan dan tujuan tabungan belum punya UI (Phase 7), sehingga `confirmedSavingsAmount`
  di penggunaan normal selalu Rp0; pengaman ubah/hapus pemasukan sudah diuji dengan data uji.
- Riwayat memuat seluruh transaksi aktif ke klien lalu memfilter secara lokal; belum ada
  paginasi/kueri di level database. Filter belum disimpan di URL, jadi hilang saat reload.
- "Urungkan" hanya tersedia untuk hapus (bukan ubah), hanya di memori, dan hilang jika halaman
  dimuat ulang.
- Keterangan transaksi belum dibatasi panjangnya (catatan dibatasi 300 karakter) dan tanggal masa
  depan belum ditolak.
- Belum ada kategori kustom, anggaran per kategori, impor/ekspor, atau rollover periode otomatis.
- Bundel produksi masih satu chunk besar; code-splitting menunggu fase optimasi.
