import {
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleAlert,
  Database,
  GraduationCap,
  Monitor,
  Moon,
  Repeat2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppData } from '@/app/providers/appDataContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Sheet } from '@/components/ui/Sheet';
import { MODE_SHORT_LABEL } from '@/features/budget/budgetStatusMeta';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { cn } from '@/lib/cn';
import { useTheme, type ThemePreference } from '@/lib/theme';
import { getPeriodBounds, PERIOD_OPTIONS, toLocalDateKey } from '@/lib/dates';
import { updateAmountVisibility } from '@/features/settings/settingsService';
import {
  getCurrentCustomPeriod,
  updateReportingPeriod,
} from '@/features/settings/reportingPeriodService';
import type { FinancialMode, PeriodType } from '@/types/domain';

const UPCOMING_SECTIONS = [
  {
    title: 'Pengingat harian',
    description:
      'Atur pengingat catat harian dan peringatan anggaran. Pengiriman di latar belakang tidak selalu dijamin browser.',
    icon: Bell,
  },
  {
    title: 'Privasi & cadangan',
    description:
      'Ekspor cadangan JSON, pulihkan data, dan hapus data lokal. Semua data tersimpan di perangkat ini.',
    icon: Database,
  },
  {
    title: 'Tentang Porsi',
    description:
      'Porsi adalah alat bantu belajar mengatur keuangan, bukan penasihat keuangan berizin atau penjamin hasil.',
    icon: UserRound,
  },
] as const;

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; icon: LucideIcon }> = [
  { value: 'light', label: 'Terang', icon: Sun },
  { value: 'dark', label: 'Gelap', icon: Moon },
  { value: 'system', label: 'Sistem', icon: Monitor },
];

function ThemeCard() {
  const { preference, setPreference } = useTheme();
  return (
    <Card padding="lg" className="mb-5" aria-labelledby="judul-tema">
      <h2 id="judul-tema" className="font-display text-lg font-bold text-ink">
        Tampilan
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
        Pilih mode terang atau gelap. &ldquo;Sistem&rdquo; mengikuti pengaturan perangkatmu.
      </p>
      <div
        role="radiogroup"
        aria-labelledby="judul-tema"
        className="mt-4 grid grid-cols-3 gap-1 rounded-[var(--radius-button)] border border-divider bg-background p-1"
      >
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon;
          const selected = preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPreference(option.value)}
              className={cn(
                'flex h-11 items-center justify-center gap-2 rounded-[11px] text-sm font-medium',
                'transition-[background-color,color,box-shadow] duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                selected
                  ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]'
                  : 'text-ink-secondary-strong hover:text-ink',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {option.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

const SWITCH_NOTES = [
  'Riwayat transaksi, anggaran, dan tabungan tetap tersimpan.',
  'Kategori lama tetap ada dan labelnya tidak berubah.',
  'Kategori dan sumber pemasukan untuk mode baru langsung tersedia.',
  'Persentase tetap 50/30/20 dan tidak bisa diubah.',
] as const;

export function ProfilePage() {
  useDocumentTitle('Profil');
  const { profile, settings, switchMode, reload } = useAppData();

  const currentMode: FinancialMode = profile?.mode ?? 'income';
  const [sheetOpen, setSheetOpen] = useState(false);
  const [targetMode, setTargetMode] = useState<FinancialMode>('student');
  const [saving, setSaving] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType | null>(null);
  const [customStartDate, setCustomStartDate] = useState(
    () => getPeriodBounds('monthly').startDate,
  );
  const [customEndDate, setCustomEndDate] = useState(() => toLocalDateKey(new Date()));
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    if (settings?.periodType !== 'custom') return;
    let cancelled = false;
    getCurrentCustomPeriod().then((period) => {
      if (cancelled || !period) return;
      setCustomStartDate(period.startDate);
      setCustomEndDate(period.endDate);
    });
    return () => {
      cancelled = true;
    };
  }, [settings?.periodType]);

  function openSwitchSheet() {
    setTargetMode(currentMode === 'student' ? 'income' : 'student');
    setSwitchError(null);
    setSheetOpen(true);
  }

  async function savePeriod(periodType: PeriodType) {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await updateReportingPeriod(periodType);
      setSelectedPeriod(periodType);
      reload();
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : 'Periode gagal diperbarui.');
    } finally {
      setSettingsSaving(false);
    }
  }

  function choosePeriod(periodType: PeriodType) {
    if (periodType === 'custom') {
      setSelectedPeriod('custom');
      setSettingsError(null);
      return;
    }
    void savePeriod(periodType);
  }

  async function saveCustomPeriod() {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await updateReportingPeriod('custom', {
        startDate: customStartDate,
        endDate: customEndDate,
      });
      setSelectedPeriod('custom');
      reload();
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : 'Periode kustom gagal disimpan.');
    } finally {
      setSettingsSaving(false);
    }
  }

  async function setAmountsHidden(hideAmounts: boolean) {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await updateAmountVisibility(hideAmounts);
      reload();
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : 'Pengaturan gagal disimpan.');
    } finally {
      setSettingsSaving(false);
    }
  }

  async function confirmSwitch() {
    if (targetMode === currentMode) return;
    setSaving(true);
    setSwitchError(null);
    try {
      await switchMode(targetMode);
      setSheetOpen(false);
      setStatusMessage(
        `Mode keuangan diganti ke ${MODE_SHORT_LABEL[targetMode]}. Riwayat transaksimu tetap tersimpan.`,
      );
    } catch (cause) {
      setSwitchError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Mode keuangan gagal diganti. Coba lagi.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Profil"
        description="Pengaturan Porsi ada di sini. Tidak perlu akun, email, atau data bank."
      />

      <Card padding="lg" className="mb-5">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-primary-soft text-primary-strong"
          >
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-ink">
              Data milikmu, di perangkatmu
            </h2>
            <p className="mt-1 max-w-[58ch] text-sm leading-relaxed text-ink-secondary-strong">
              Porsi bekerja lokal dan tetap bisa dipakai tanpa internet. Penyimpanan browser bisa
              terhapus, jadi biasakan membuat cadangan setelah fitur ini tersedia.
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg" className="mb-5" aria-labelledby="judul-mode-keuangan">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-primary-soft text-primary-strong"
          >
            <SlidersHorizontal className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="judul-mode-keuangan" className="font-display text-lg font-bold text-ink">
                Mode keuangan
              </h2>
              <Badge tone="primary">{MODE_SHORT_LABEL[currentMode]}</Badge>
            </div>
            <p className="mt-1 max-w-[58ch] text-sm leading-relaxed text-ink-secondary-strong">
              {currentMode === 'student'
                ? 'Kamu memakai Mode Pelajar: istilah uang saku, kategori sekolah, dan sumber pemasukan pelajar.'
                : 'Kamu memakai Mode Berpenghasilan: istilah pendapatan, kategori rumah tangga, dan sumber pemasukan pekerjaan.'}{' '}
              Mengganti mode tidak menghapus riwayat transaksi.
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={openSwitchSheet}
              iconLeft={<Repeat2 aria-hidden="true" className="size-4" />}
            >
              Ganti mode keuangan
            </Button>
          </div>
        </div>
      </Card>

      {statusMessage ? (
        <p
          role="status"
          className="mb-5 flex items-start gap-2 rounded-[var(--radius-button)] border border-primary/20 bg-primary-soft px-4 py-3 text-sm leading-relaxed text-primary-strong"
        >
          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{statusMessage}</span>
        </p>
      ) : null}

      <ThemeCard />

      <Card padding="lg" className="mb-5" aria-labelledby="judul-preferensi-tampilan">
        <h2 id="judul-preferensi-tampilan" className="font-display text-lg font-bold text-ink">
          Ringkasan &amp; privasi layar
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
          Pilih rentang laporan dan sembunyikan nominal saat layar terlihat orang lain.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Select
            label="Periode laporan"
            value={selectedPeriod ?? settings?.periodType ?? 'monthly'}
            disabled={settingsSaving}
            onChange={(event) => choosePeriod(event.target.value as PeriodType)}
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <div className="flex items-center">
            <Switch
              checked={settings?.hideAmounts ?? false}
              disabled={settingsSaving || !settings}
              onCheckedChange={(checked) => void setAmountsHidden(checked)}
              label="Sembunyikan nominal"
              description="Nominal di beranda dan anggaran diganti dengan tanda titik."
            />
          </div>
        </div>
        {(selectedPeriod ?? settings?.periodType) === 'custom' ? (
          <div className="mt-5 grid gap-4 rounded-[var(--radius-card)] border border-divider bg-background p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Input
              label="Tanggal mulai"
              type="date"
              value={customStartDate}
              onChange={(event) => setCustomStartDate(event.target.value)}
            />
            <Input
              label="Tanggal selesai"
              type="date"
              value={customEndDate}
              onChange={(event) => setCustomEndDate(event.target.value)}
            />
            <Button onClick={() => void saveCustomPeriod()} loading={settingsSaving}>
              Simpan periode
            </Button>
          </div>
        ) : null}
        {settingsError ? (
          <p role="alert" className="mt-4 text-sm text-danger-strong">
            {settingsError}
          </p>
        ) : null}
      </Card>

      <Card padding="none" className="overflow-hidden">
        <ul className="divide-y divide-divider">
          {UPCOMING_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <li key={section.title} className="flex items-start gap-3.5 px-5 py-4 sm:px-6">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-background text-ink-secondary-strong"
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-medium text-ink">{section.title}</h3>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-secondary"
                    />
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary-strong">
                    {section.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <p className="mt-4 text-sm text-ink-secondary-strong">
        Pengaturan lainnya akan bisa dibuka pada tahap berikutnya.
      </p>

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (saving) return;
          setSheetOpen(open);
        }}
        title="Ganti mode keuangan"
        description="Pilih tampilan yang paling sesuai dengan kondisimu saat ini."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setSheetOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button
              onClick={() => void confirmSwitch()}
              loading={saving}
              disabled={targetMode === currentMode || saving}
            >
              Ganti ke mode {MODE_SHORT_LABEL[targetMode]}
            </Button>
          </div>
        }
      >
        <fieldset className="pt-1">
          <legend className="sr-only">Mode keuangan baru</legend>
          <div className="flex flex-col gap-3">
            <ChoiceCard
              name="mode-switch"
              value="student"
              checked={targetMode === 'student'}
              onChange={(value) => setTargetMode(value as FinancialMode)}
              title="Pelajar"
              description="Untuk uang saku, beasiswa, hadiah, atau kerja paruh waktu."
              icon={<GraduationCap className="size-5" />}
            />
            <ChoiceCard
              name="mode-switch"
              value="income"
              checked={targetMode === 'income'}
              onChange={(value) => setTargetMode(value as FinancialMode)}
              title="Berpenghasilan"
              description="Untuk gaji, upah, freelance, usaha, atau penghasilan lain."
              icon={<BriefcaseBusiness className="size-5" />}
            />
          </div>
        </fieldset>

        <p className="mt-4 text-sm text-ink-secondary-strong">
          {targetMode === currentMode
            ? 'Pilih mode yang berbeda untuk mengganti tampilan.'
            : `Mode saat ini: ${MODE_SHORT_LABEL[currentMode]}.`}
        </p>

        <ul className="mt-4 flex flex-col gap-2 border-t border-divider pt-4 text-sm text-ink">
          {SWITCH_NOTES.map((note) => (
            <li key={note} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="leading-relaxed">{note}</span>
            </li>
          ))}
        </ul>

        {switchError ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-strong"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{switchError}</span>
          </p>
        ) : null}
      </Sheet>
    </>
  );
}
