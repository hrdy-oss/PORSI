import { Archive, ArrowDownLeft, ArrowUpRight, Check, Plus, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAppData } from '@/app/providers/appDataContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { RupiahInput } from '@/components/ui/RupiahInput';
import { Select } from '@/components/ui/Select';
import {
  createEmergencyWithdrawal,
  createSavingsDeposit,
  createSavingsGoal,
  getSavingsOverview,
  setSavingsGoalArchived,
  type SavingsOverview,
} from '@/features/savings/savingsService';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateKeyLong, toLocalDateKey } from '@/lib/dates';
import { formatRupiah } from '@/lib/currency';
import { useDataVersion } from '@/lib/dataVersion';
import type { SavingsDestination } from '@/types/domain';

type FormKind = 'deposit' | 'goal' | 'withdrawal' | null;

function displayAmount(value: number, hidden: boolean) {
  return hidden ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatRupiah(value);
}

function SavingsForms({
  kind,
  overview,
  hideAmounts,
  onClose,
  onSaved,
}: {
  kind: Exclude<FormKind, null>;
  overview: SavingsOverview;
  hideAmounts: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [allocationId, setAllocationId] = useState('');
  const [destinationType, setDestinationType] = useState<SavingsDestination>('unassigned');
  const [destinationId, setDestinationId] = useState('');
  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [dateKey, setDateKey] = useState(() => toLocalDateKey(new Date()));
  const selectedAllocationId = allocationId || overview.pendingAllocations[0]?.allocationId || '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (amount === null) {
      setError('Masukkan nominal yang lebih dari Rp0.');
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      if (kind === 'deposit') {
        await createSavingsDeposit({
          amount,
          allocationId: selectedAllocationId,
          destinationType,
          ...(destinationId ? { destinationId } : {}),
          dateKey,
        });
        onSaved('Setoran tabungan tercatat.');
      } else if (kind === 'goal') {
        await createSavingsGoal({ title, targetAmount: amount, ...(deadline ? { deadline } : {}) });
        onSaved('Target tabungan dibuat.');
      } else {
        if (!confirmed) throw new Error('Konfirmasi penarikan dana darurat terlebih dahulu.');
        await createEmergencyWithdrawal({ amount, reason, dateKey });
        onSaved('Penarikan dana darurat tercatat.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Data gagal disimpan.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const titleText =
    kind === 'deposit'
      ? 'Setor tabungan'
      : kind === 'goal'
        ? 'Buat target tabungan'
        : 'Tarik dana darurat';
  return (
    <Card padding="lg" className="mb-5" aria-labelledby="judul-form-tabungan">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="judul-form-tabungan" className="font-display text-xl font-bold text-ink">
            {titleText}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary-strong">
            Catatan ini tersimpan lokal dan bisa dilihat di riwayat tabungan.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Tutup
        </Button>
      </div>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="mt-5 flex flex-col gap-4"
      >
        <RupiahInput
          label={kind === 'goal' ? 'Nominal target' : 'Nominal'}
          value={amount}
          onChange={setAmount}
          required
          hint={
            kind === 'deposit'
              ? 'Tidak boleh melebihi alokasi tabungan yang masih tertunda.'
              : undefined
          }
        />
        {kind === 'deposit' ? (
          <>
            {overview.pendingAllocations.length > 0 ? (
              <Select
                label="Sumber alokasi"
                value={selectedAllocationId}
                onChange={(event) => setAllocationId(event.target.value)}
              >
                {overview.pendingAllocations.map((option) => (
                  <option key={option.allocationId} value={option.allocationId}>
                    {option.incomeDescription} - tersedia{' '}
                    {displayAmount(option.pendingAmount, hideAmounts)}
                  </option>
                ))}
              </Select>
            ) : (
              <p className="rounded-[var(--radius-button)] bg-background p-3 text-sm text-ink-secondary-strong">
                Belum ada alokasi tabungan tertunda untuk disetor.
              </p>
            )}
            <Select
              label="Tujuan setoran"
              value={destinationType}
              onChange={(event) => {
                setDestinationType(event.target.value as SavingsDestination);
                setDestinationId('');
              }}
            >
              <option value="unassigned">Tabungan belum dialokasikan</option>
              <option value="emergency">Dana darurat</option>
              <option
                value="goal"
                disabled={!overview.goals.some((goal) => goal.status === 'active')}
              >
                Target tabungan
              </option>
            </Select>
            {destinationType === 'goal' ? (
              <Select
                label="Target tabungan"
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
              >
                <option value="">Pilih target aktif</option>
                {overview.goals
                  .filter((goal) => goal.status === 'active')
                  .map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
              </Select>
            ) : null}
            <Input
              label="Tanggal setoran"
              type="date"
              value={dateKey}
              onChange={(event) => setDateKey(event.target.value)}
              required
            />
          </>
        ) : null}
        {kind === 'goal' ? (
          <>
            <Input
              label="Nama target"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              required
            />
            <Input
              label="Tenggat"
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              optionalLabel="Opsional"
            />
          </>
        ) : null}
        {kind === 'withdrawal' ? (
          <>
            <Input
              label="Alasan penarikan"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={300}
              required
            />
            <Input
              label="Tanggal penarikan"
              type="date"
              value={dateKey}
              onChange={(event) => setDateKey(event.target.value)}
              required
            />
            <label className="flex min-h-11 items-start gap-3 rounded-[var(--radius-button)] border border-divider p-3 text-sm leading-relaxed text-ink">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Saya memahami bahwa penarikan mengurangi saldo dana darurat dan tidak mengubah
                alokasi 20% pemasukan.
              </span>
            </label>
          </>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-[var(--radius-button)] bg-danger-soft px-4 py-3 text-sm text-danger-strong"
          >
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={kind === 'deposit' && overview.pendingAllocations.length === 0}
          >
            {kind === 'deposit'
              ? 'Simpan setoran'
              : kind === 'goal'
                ? 'Simpan target'
                : 'Konfirmasi penarikan'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SavingsContents({
  overview,
  onOpenForm,
}: {
  overview: SavingsOverview;
  onOpenForm: (kind: Exclude<FormKind, null>) => void;
}) {
  const { settings } = useAppData();
  const hidden = settings?.hideAmounts ?? false;
  const goalNames = new Map(overview.goals.map((goal) => [goal.id, goal.title]));
  const activity = [
    ...overview.deposits.map((item) => ({
      id: item.id,
      date: item.depositedAt,
      title:
        item.destinationType === 'goal' && item.destinationId
          ? `Setoran - ${goalNames.get(item.destinationId) ?? 'Target tabungan'}`
          : item.destinationType === 'emergency'
            ? 'Setoran - Dana darurat'
            : 'Setoran - Tabungan belum dialokasikan',
      amount: item.amount,
      direction: 'in' as const,
    })),
    ...overview.withdrawals.map((item) => ({
      id: item.id,
      date: item.withdrawnAt,
      title: 'Penarikan dana darurat',
      detail: item.reason,
      amount: item.amount,
      direction: 'out' as const,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <section className="mb-6 grid gap-4 sm:grid-cols-3" aria-label="Ringkasan tabungan">
        <Card padding="md">
          <p className="text-sm text-ink-secondary-strong">Rencana belum disisihkan</p>
          <p className="mt-2 tabular-nums font-display text-2xl font-bold">
            {displayAmount(overview.pendingAmount, hidden)}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-sm text-ink-secondary-strong">Total setoran terkonfirmasi</p>
          <p className="mt-2 tabular-nums font-display text-2xl font-bold text-savings-strong">
            {displayAmount(overview.confirmedAmount, hidden)}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-sm text-ink-secondary-strong">Saldo dana darurat</p>
          <p className="mt-2 tabular-nums font-display text-2xl font-bold">
            {displayAmount(overview.emergencyBalance, hidden)}
          </p>
        </Card>
      </section>

      <div className="mb-8 flex flex-wrap gap-3">
        <Button
          onClick={() => onOpenForm('deposit')}
          iconLeft={<ArrowDownLeft aria-hidden="true" className="size-4" />}
        >
          Setor tabungan
        </Button>
        <Button
          variant="secondary"
          onClick={() => onOpenForm('goal')}
          iconLeft={<Plus aria-hidden="true" className="size-4" />}
        >
          Buat target
        </Button>
        <Button
          variant="secondary"
          onClick={() => onOpenForm('withdrawal')}
          iconLeft={<ShieldAlert aria-hidden="true" className="size-4" />}
        >
          Tarik dana darurat
        </Button>
      </div>

      <section className="mb-8" aria-labelledby="judul-target-tabungan">
        <h2 id="judul-target-tabungan" className="font-display text-xl font-bold text-ink">
          Target tabungan
        </h2>
        {overview.goals.length === 0 ? (
          <Card padding="md" className="mt-3">
            <p className="text-sm text-ink-secondary-strong">
              Belum ada target. Buat target kecil untuk memberi arah pada setoranmu.
            </p>
          </Card>
        ) : (
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {overview.goals.map((goal) => {
              const percent = Math.min(100, (goal.contributedAmount / goal.targetAmount) * 100);
              return (
                <li key={goal.id}>
                  <Card padding="md">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-semibold text-ink">
                          {goal.title}
                        </h3>
                        {goal.deadline ? (
                          <p className="mt-1 text-xs text-ink-secondary-strong">
                            Tenggat {formatDateKeyLong(goal.deadline)}
                          </p>
                        ) : null}
                      </div>
                      <Badge
                        tone={
                          goal.status === 'completed'
                            ? 'primary'
                            : goal.status === 'archived'
                              ? 'neutral'
                              : 'savings'
                        }
                      >
                        {goal.status === 'completed'
                          ? 'Selesai'
                          : goal.status === 'archived'
                            ? 'Diarsipkan'
                            : 'Aktif'}
                      </Badge>
                    </div>
                    <div className="mt-4 flex justify-between gap-3 text-sm">
                      <span className="tabular-nums">
                        {displayAmount(goal.contributedAmount, hidden)} terkumpul
                      </span>
                      <span className="tabular-nums text-ink-secondary-strong">
                        dari {displayAmount(goal.targetAmount, hidden)}
                      </span>
                    </div>
                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-background"
                      role="progressbar"
                      aria-label={`Progres target ${goal.title}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percent)}
                    >
                      <div
                        className="h-full rounded-full bg-savings"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-4"
                      onClick={() =>
                        void setSavingsGoalArchived(goal.id, goal.status !== 'archived')
                      }
                      iconLeft={<Archive aria-hidden="true" className="size-4" />}
                    >
                      {goal.status === 'archived' ? 'Aktifkan target' : 'Arsipkan target'}
                    </Button>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="judul-riwayat-tabungan">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="judul-riwayat-tabungan" className="font-display text-xl font-bold text-ink">
              Riwayat tabungan
            </h2>
            <p className="mt-1 text-sm text-ink-secondary-strong">
              Setoran dan penarikan disimpan sebagai catatan terpisah.
            </p>
          </div>
          <Link
            className="min-h-11 rounded-[var(--radius-button)] px-3 py-2 text-sm font-medium text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
            to="/transaksi"
          >
            Semua transaksi
          </Link>
        </div>
        {activity.length === 0 ? (
          <Card padding="md" className="mt-3">
            <p className="text-sm text-ink-secondary-strong">
              Belum ada setoran atau penarikan tabungan.
            </p>
          </Card>
        ) : (
          <ul className="mt-3 divide-y divide-divider rounded-[var(--radius-card)] border border-divider bg-surface px-4">
            {activity.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-4">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${item.direction === 'in' ? 'bg-savings-soft text-savings-strong' : 'bg-background text-ink-secondary-strong'}`}
                >
                  {item.direction === 'in' ? (
                    <ArrowDownLeft className="size-4" />
                  ) : (
                    <ArrowUpRight className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-sm text-ink-secondary-strong">
                    {formatDateKeyLong(toLocalDateKey(new Date(item.date)))}
                    {'detail' in item && item.detail ? ` - ${item.detail}` : ''}
                  </p>
                </div>
                <p className="tabular-nums shrink-0 font-medium">
                  {item.direction === 'out' ? '-' : '+'}
                  {displayAmount(item.amount, hidden)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function SavingsPage() {
  useDocumentTitle('Tabungan');
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings } = useAppData();
  const version = useDataVersion();
  const [formKind, setFormKind] = useState<FormKind>(() =>
    searchParams.get('aksi') === 'setor-tabungan' ? 'deposit' : null,
  );
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{
    key: string;
    overview?: SavingsOverview;
    error?: string;
  } | null>(null);
  const key = `${version}:${retry}`;

  useEffect(() => {
    let cancelled = false;
    getSavingsOverview()
      .then((overview) => {
        if (!cancelled) setResult({ key, overview });
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setResult({
            key,
            error: cause instanceof Error ? cause.message : 'Data tabungan gagal dimuat.',
          });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  function closeForm() {
    setFormKind(null);
    if (searchParams.has('aksi')) setSearchParams({}, { replace: true });
  }

  function saved(text: string) {
    setMessage(text);
    closeForm();
    setRetry((value) => value + 1);
  }

  const current = result?.key === key ? result : null;
  return (
    <>
      <PageHeader
        title="Tabungan & dana darurat"
        description="Bedakan rencana 20% dari uang yang benar-benar sudah kamu sisihkan. Setoran dan penarikan tetap tercatat."
      />
      {message ? (
        <p
          role="status"
          className="mb-5 flex items-center gap-2 rounded-[var(--radius-button)] bg-primary-soft px-4 py-3 text-sm text-primary-strong"
        >
          <Check aria-hidden="true" className="size-4" />
          {message}
        </p>
      ) : null}
      {!current ? (
        <Card padding="lg" role="status">
          Memuat catatan tabungan.
        </Card>
      ) : current.error ? (
        <Card padding="lg" role="alert">
          <p>{current.error}</p>
          <Button
            className="mt-3"
            variant="secondary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Coba lagi
          </Button>
        </Card>
      ) : current.overview ? (
        <>
          {formKind ? (
            <SavingsForms
              kind={formKind}
              overview={current.overview}
              hideAmounts={settings?.hideAmounts ?? false}
              onClose={closeForm}
              onSaved={saved}
            />
          ) : null}
          <SavingsContents overview={current.overview} onOpenForm={setFormKind} />
        </>
      ) : null}
    </>
  );
}
