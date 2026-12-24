import {
  BriefcaseBusiness,
  CalendarDays,
  GraduationCap,
  Info,
  LockKeyhole,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Input } from '@/components/ui/Input';
import { RupiahInput } from '@/components/ui/RupiahInput';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { allocateIncome } from '@/engines/allocation/allocateIncome';
import { hasFirstIncome, hasSavingsGoal, type OnboardingDraft } from '@/features/onboarding/draft';
import type { StepErrors } from '@/features/onboarding/stepValidation';
import { formatRupiah } from '@/lib/currency';
import { formatDateKeyLong, formatPeriodLabel, getPeriodBounds, PERIOD_OPTIONS } from '@/lib/dates';
import { MODE_SHORT_LABEL } from '@/features/budget/budgetStatusMeta';
import { getDeviceTimezone } from '@/features/onboarding/onboardingService';
import type { FinancialMode, IncomeSource, PeriodType } from '@/types/domain';

export type SourcesStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface StepProps {
  draft: OnboardingDraft;
  errors: StepErrors;
  update: <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => void;
  sources: IncomeSource[];
  sourcesStatus: SourcesStatus;
}

function StepHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-[56ch] text-[0.9375rem] leading-relaxed text-ink-secondary-strong">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function GroupError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 text-sm text-danger-strong">
      {message}
    </p>
  );
}

function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-button)] border border-divider bg-background px-4 py-3 text-sm leading-relaxed text-ink-secondary-strong">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
      <p>{children}</p>
    </div>
  );
}

export function WelcomeStep() {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
        Persiapan singkat
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
        Uangmu, dibagi dengan porsi yang jelas.
      </h1>
      <p className="mt-3 max-w-[54ch] text-base leading-relaxed text-ink-secondary-strong">
        Porsi membantumu mencatat pemasukan dan pengeluaran, lalu membagi setiap pemasukan dengan
        aturan tetap 50% kebutuhan, 30% keinginan, dan 20% tabungan.
      </p>

      <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-[var(--radius-card)] border border-primary/15 bg-primary-soft px-3 py-4 sm:px-4 sm:py-5">
          <p className="tabular-nums font-display text-2xl font-bold text-primary-strong sm:text-3xl">
            50%
          </p>
          <p className="mt-1 text-xs font-medium leading-snug text-primary-strong sm:text-sm">
            Kebutuhan
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-wants/20 bg-wants-soft px-3 py-4 sm:px-4 sm:py-5">
          <p className="tabular-nums font-display text-2xl font-bold text-wants-strong sm:text-3xl">
            30%
          </p>
          <p className="mt-1 text-xs font-medium leading-snug text-wants-strong sm:text-sm">
            Keinginan
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-savings/20 bg-savings-soft px-3 py-4 sm:px-4 sm:py-5">
          <p className="tabular-nums font-display text-2xl font-bold text-savings-strong sm:text-3xl">
            20%
          </p>
          <p className="mt-1 text-xs font-medium leading-snug text-savings-strong sm:text-sm">
            Tabungan
          </p>
        </div>
      </div>

      <ul className="mt-6 flex flex-col gap-3 text-[0.9375rem] text-ink">
        <li className="flex items-start gap-2.5">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          Tanpa login, akun bank, atau data pribadi yang tidak perlu.
        </li>
        <li className="flex items-start gap-2.5">
          <Wallet aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          Porsi 50/30/20 terkunci dan tidak bisa diubah lewat pengaturan.
        </li>
        <li className="flex items-start gap-2.5">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          Semua data tersimpan di perangkat ini dan tetap bisa dipakai tanpa internet.
        </li>
      </ul>
    </div>
  );
}

export function ModeStep({ draft, errors, update }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Kamu sedang di posisi mana?"
        description="Mode hanya mengubah tampilan, kategori, dan istilah yang kamu lihat. Aturan 50/30/20 tetap sama."
      />
      <fieldset>
        <legend className="sr-only">Pilih mode keuangan</legend>
        <div className="flex flex-col gap-3">
          <ChoiceCard
            name="mode"
            value="student"
            checked={draft.mode === 'student'}
            onChange={(value) => update('mode', value as FinancialMode)}
            title="Saya masih pelajar"
            description="Uang saku harian, mingguan, atau bulanan, beasiswa, hadiah, atau kerja paruh waktu."
            icon={<GraduationCap className="size-5" />}
          />
          <ChoiceCard
            name="mode"
            value="income"
            checked={draft.mode === 'income'}
            onChange={(value) => update('mode', value as FinancialMode)}
            title="Saya sudah berpenghasilan"
            description="Gaji, upah mingguan, freelance, usaha, komisi, atau penghasilan sampingan."
            icon={<BriefcaseBusiness className="size-5" />}
          />
        </div>
        <GroupError message={errors.mode} />
      </fieldset>
      <InfoNote>
        Kamu bisa berganti mode nanti dari halaman Profil. Riwayat transaksi, kategori lama, dan
        catatan keuanganmu tidak akan dihapus.
      </InfoNote>
    </div>
  );
}

export function AllocationStep() {
  const rows = [
    {
      name: 'Kebutuhan — 50%',
      copy: 'Makan, transportasi, pendidikan, kesehatan, dan hal wajib lainnya.',
      bar: 'bg-primary',
      width: '50%',
    },
    {
      name: 'Keinginan — 30%',
      copy: 'Jajan, nongkrong, game, hobi, dan pengeluaran opsional.',
      bar: 'bg-wants',
      width: '30%',
    },
    {
      name: 'Tabungan — 20%',
      copy: 'Rencana tabungan yang baru dianggap nyata setelah kamu sisihkan.',
      bar: 'bg-savings',
      width: '20%',
    },
  ];

  return (
    <div>
      <StepHeading
        title="Tiga amplop, satu aturan tetap"
        description="Setiap pemasukan yang kamu catat langsung dibagi otomatis. Tidak ada pengaturan geser untuk mengubah persentasenya."
      />
      <ul className="flex flex-col gap-5">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium text-ink">{row.name}</p>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-background">
              <div className={`h-full rounded-full ${row.bar}`} style={{ width: row.width }} />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary-strong">{row.copy}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-[var(--radius-card)] border border-divider bg-background p-4">
        <h2 className="font-display text-base font-semibold text-ink">Jujur soal angka</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary-strong">
          Kalau kebutuhan wajibmu ternyata lebih dari 50%, itu wajar. Aturan ini alat bantu belajar,
          bukan alasan untuk melewatkan makanan, kesehatan, pendidikan, atau transportasi. Porsi
          juga tidak akan menutupi pengeluaran berlebih dengan mengambil tabunganmu diam-diam.
        </p>
      </div>
      <InfoNote>
        Rencana tabungan 20% belum dianggap uang yang sudah tersimpan sampai kamu mencatat setoran
        tabungan secara terpisah.
      </InfoNote>
    </div>
  );
}

export function PeriodStep({ draft, errors, update }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Seberapa sering kamu ingin melihat anggaran?"
        description="Periode menentukan rentang laporan dan ringkasan di Beranda. Pemasukan tetap bisa dicatat kapan saja, termasuk bila tidak teratur."
      />
      <fieldset>
        <legend className="sr-only">Pilih periode keuangan</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {PERIOD_OPTIONS.map((option) => (
            <ChoiceCard
              key={option.value}
              name="periodType"
              value={option.value}
              checked={draft.periodType === option.value}
              onChange={(value) => update('periodType', value as PeriodType)}
              title={option.label}
              description={option.description}
            />
          ))}
        </div>
        <GroupError message={errors.periodType} />
      </fieldset>

      {draft.periodType === 'custom' ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Input
            label="Tanggal mulai"
            type="date"
            required
            value={draft.customStartDate}
            error={errors.customStartDate}
            onChange={(event) => update('customStartDate', event.target.value)}
          />
          <Input
            label="Tanggal selesai"
            type="date"
            required
            min={draft.customStartDate}
            value={draft.customEndDate}
            error={errors.customEndDate}
            onChange={(event) => update('customEndDate', event.target.value)}
          />
        </div>
      ) : null}

      <InfoNote>
        Pemasukan yang tidak teratur, misalnya uang saku harian atau pembayaran freelance, bisa
        dicatat saat uangnya diterima. Laporan tetap mengikuti periode yang kamu pilih di sini.
      </InfoNote>
    </div>
  );
}

export function OpeningCashStep({ draft, update }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Ada saldo kas yang ingin dicatat?"
        description="Opsional. Isi jumlah uang tunai atau saldo yang benar-benar kamu pegang hari ini, atau lewati saja."
      />
      <RupiahInput
        label="Saldo kas awal"
        optionalLabel="Opsional"
        value={draft.openingCash}
        onChange={(value) => update('openingCash', value)}
        hint="Contoh: uang tunai di dompet atau saldo dompet digital yang tersedia."
      />
      <InfoNote>
        Saldo kas awal disimpan terpisah dan tidak ditambahkan ke alokasi 50/30/20. Anggaran belanja
        hanya dihitung dari pemasukan yang benar-benar kamu catat.
      </InfoNote>
    </div>
  );
}

export function FirstIncomeStep({ draft, errors, update, sources, sourcesStatus }: StepProps) {
  const amount = draft.firstIncomeAmount;
  const preview = amount !== null && amount > 0 ? allocateIncome(amount) : null;

  return (
    <div>
      <StepHeading
        title="Catat pemasukan pertama"
        description="Opsional. Kalau kamu sudah punya pemasukan, masukkan sekarang agar anggaranmu langsung terisi. Kosongkan dan lewati jika belum ada."
      />
      <div className="flex flex-col gap-4">
        <RupiahInput
          label="Nominal pemasukan"
          optionalLabel="Opsional"
          value={draft.firstIncomeAmount}
          onChange={(value) => update('firstIncomeAmount', value)}
          error={errors.firstIncomeAmount}
        />

        <Select
          label="Sumber pemasukan"
          value={draft.firstIncomeSourceId ?? ''}
          error={errors.firstIncomeSourceId}
          disabled={sourcesStatus === 'loading' || sourcesStatus === 'idle'}
          onChange={(event) =>
            update('firstIncomeSourceId', event.target.value === '' ? null : event.target.value)
          }
          hint={
            sourcesStatus === 'error'
              ? 'Sumber pemasukan gagal dimuat. Coba muat ulang halaman.'
              : undefined
          }
        >
          <option value="">
            {sourcesStatus === 'loading' || sourcesStatus === 'idle'
              ? 'Memuat sumber pemasukan…'
              : 'Pilih sumber pemasukan'}
          </option>
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </Select>

        <Input
          label="Keterangan"
          placeholder="Contoh: Uang saku Desember"
          value={draft.firstIncomeDescription}
          error={errors.firstIncomeDescription}
          onChange={(event) => update('firstIncomeDescription', event.target.value)}
        />

        <Input
          label="Tanggal pemasukan"
          type="date"
          value={draft.firstIncomeDate}
          error={errors.firstIncomeDate}
          onChange={(event) => update('firstIncomeDate', event.target.value)}
        />
      </div>

      <div
        className="mt-6 rounded-[var(--radius-card)] border border-divider bg-background p-4 sm:p-5"
        aria-live="polite"
      >
        <h2 className="font-display text-base font-semibold text-ink">Pratinjau pembagian</h2>
        {preview ? (
          <>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary-strong">Kebutuhan (50%)</dt>
                <dd className="tabular-nums font-medium text-primary-strong">
                  {formatRupiah(preview.needs)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary-strong">Keinginan (30%)</dt>
                <dd className="tabular-nums font-medium text-wants-strong">
                  {formatRupiah(preview.wants)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary-strong">Rencana tabungan (20%)</dt>
                <dd className="tabular-nums font-medium text-savings-strong">
                  {formatRupiah(preview.savings)}
                </dd>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-divider pt-2.5">
                <dt className="font-medium text-ink">Total anggaran belanja</dt>
                <dd className="tabular-nums font-display text-base font-bold text-ink">
                  {formatRupiah(preview.needs + preview.wants)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-secondary-strong">
              Total ketiganya selalu sama persis dengan nominal pemasukan, termasuk angka ganjil
              seperti Rp1.000.001. Tabungan di atas masih berupa rencana.
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary-strong">
            Masukkan nominal untuk melihat pembagian 50/30/20-nya. Belum ada yang disimpan sampai
            kamu menyelesaikan persiapan.
          </p>
        )}
      </div>
    </div>
  );
}

export function GoalStep({ draft, errors, update }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Punya target tabungan kecil?"
        description="Opsional. Target membantu memberi arah pada 20% tabunganmu. Kamu tetap yang memutuskan kapan menyisihkannya."
      />
      <div className="flex flex-col gap-4">
        <Input
          label="Nama target"
          placeholder="Contoh: Dana darurat atau laptop"
          value={draft.goalTitle}
          error={errors.goalTitle}
          onChange={(event) => update('goalTitle', event.target.value)}
        />
        <RupiahInput
          label="Target tabungan"
          value={draft.goalTarget}
          onChange={(value) => update('goalTarget', value)}
          error={errors.goalTarget}
        />
        <Input
          label="Target selesai"
          type="date"
          optionalLabel="Opsional"
          value={draft.goalDeadline}
          error={errors.goalDeadline}
          onChange={(event) => update('goalDeadline', event.target.value)}
        />
      </div>
      <InfoNote>
        Target tabungan tidak mengunci uangmu dan tidak mengubah porsi 20%. Lewati langkah ini bila
        belum punya target.
      </InfoNote>
    </div>
  );
}

export function ReminderStep({ draft, errors, update }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Mau diingatkan mencatat?"
        description="Pengingat membantu membangun kebiasaan lapor harian. Kamu bisa mengubahnya nanti di Profil."
      />
      <div className="rounded-[var(--radius-card)] border border-divider bg-background p-4 sm:p-5">
        <Switch
          label="Pengingat harian"
          description="Ingatkan aku mencatat pengeluaran hari ini."
          checked={draft.reminderEnabled}
          onCheckedChange={(checked) => update('reminderEnabled', checked)}
        />
        {draft.reminderEnabled ? (
          <div className="mt-5 max-w-xs">
            <Input
              label="Jam pengingat"
              type="time"
              value={draft.reminderTime}
              error={errors.reminderTime}
              onChange={(event) => update('reminderTime', event.target.value)}
            />
          </div>
        ) : null}
      </div>
      <InfoNote>
        Pengingat di latar belakang tidak selalu bisa dijamin browser atau sistem operasi. Porsi
        juga menampilkan pengingat di dalam aplikasi saat kamu membukanya. Zona waktu perangkat:{' '}
        {getDeviceTimezone()}.
      </InfoNote>
    </div>
  );
}

export function ReviewStep({ draft, sources }: StepProps) {
  const now = new Date();
  const bounds =
    draft.periodType === 'custom'
      ? { startDate: draft.customStartDate, endDate: draft.customEndDate }
      : getPeriodBounds(draft.periodType ?? 'monthly', now);
  const periodOption = PERIOD_OPTIONS.find((option) => option.value === draft.periodType);
  const sourceName =
    sources.find((source) => source.id === draft.firstIncomeSourceId)?.name ??
    (draft.firstIncomeSourceId ? 'Sumber tidak ditemukan' : 'Belum dipilih');

  return (
    <div>
      <StepHeading
        title="Periksa sekali lagi"
        description="Semua pengaturan ini bisa diubah nanti. Tekan tombol di bawah untuk menyimpan dan membuka Beranda."
      />
      <dl className="divide-y divide-divider rounded-[var(--radius-card)] border border-divider">
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Mode keuangan</dt>
          <dd className="font-medium text-ink">
            {draft.mode ? MODE_SHORT_LABEL[draft.mode] : 'Belum dipilih'}
          </dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Periode</dt>
          <dd className="text-right font-medium text-ink">
            {periodOption?.label ?? 'Belum dipilih'}
            {draft.periodType ? (
              <span className="block text-sm font-normal text-ink-secondary-strong">
                {formatPeriodLabel(draft.periodType, bounds)}
              </span>
            ) : null}
          </dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Saldo kas awal</dt>
          <dd className="tabular-nums font-medium text-ink">
            {draft.openingCash !== null && draft.openingCash > 0
              ? formatRupiah(draft.openingCash)
              : 'Tidak dicatat'}
          </dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Pemasukan pertama</dt>
          <dd className="text-right font-medium text-ink">
            {hasFirstIncome(draft) ? (
              <>
                <span className="tabular-nums">{formatRupiah(draft.firstIncomeAmount ?? 0)}</span>
                <span className="block text-sm font-normal text-ink-secondary-strong">
                  {sourceName} · {formatDateKeyLong(draft.firstIncomeDate)}
                </span>
              </>
            ) : (
              'Belum dicatat'
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Target tabungan</dt>
          <dd className="text-right font-medium text-ink">
            {hasSavingsGoal(draft) ? (
              <>
                <span className="tabular-nums">{formatRupiah(draft.goalTarget ?? 0)}</span>
                <span className="block text-sm font-normal text-ink-secondary-strong">
                  {draft.goalTitle.trim() || 'Tanpa nama'}
                  {draft.goalDeadline ? ` · hingga ${formatDateKeyLong(draft.goalDeadline)}` : ''}
                </span>
              </>
            ) : (
              'Belum ada'
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-5">
          <dt className="text-sm text-ink-secondary-strong">Pengingat harian</dt>
          <dd className="font-medium text-ink">
            {draft.reminderEnabled ? `Aktif, pukul ${draft.reminderTime}` : 'Nonaktif'}
          </dd>
        </div>
      </dl>
      <InfoNote>
        Tidak ada data yang dikirim ke internet. Semua catatan tersimpan di penyimpanan lokal
        perangkat ini.
      </InfoNote>
    </div>
  );
}
