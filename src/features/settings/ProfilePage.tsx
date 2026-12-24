import {
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleAlert,
  Database,
  GraduationCap,
  Repeat2,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { useAppData } from '@/app/providers/appDataContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Sheet } from '@/components/ui/Sheet';
import { MODE_SHORT_LABEL } from '@/features/budget/budgetStatusMeta';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { FinancialMode } from '@/types/domain';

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

const SWITCH_NOTES = [
  'Riwayat transaksi, anggaran, dan tabungan tetap tersimpan.',
  'Kategori lama tetap ada dan labelnya tidak berubah.',
  'Kategori dan sumber pemasukan untuk mode baru langsung tersedia.',
  'Persentase tetap 50/30/20 dan tidak bisa diubah.',
] as const;

export function ProfilePage() {
  useDocumentTitle('Profil');
  const { profile, switchMode } = useAppData();

  const currentMode: FinancialMode = profile?.mode ?? 'income';
  const [sheetOpen, setSheetOpen] = useState(false);
  const [targetMode, setTargetMode] = useState<FinancialMode>('student');
  const [saving, setSaving] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  function openSwitchSheet() {
    setTargetMode(currentMode === 'student' ? 'income' : 'student');
    setSwitchError(null);
    setSheetOpen(true);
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
