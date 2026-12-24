import { CircleAlert, Info, Save, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { ChoiceCard } from '@/components/ui/ChoiceCard';
import { Input } from '@/components/ui/Input';
import { RupiahInput } from '@/components/ui/RupiahInput';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { allocateIncome } from '@/engines/allocation/allocateIncome';
import { suggestExpense, type SuggestionTarget } from '@/engines/suggestions/suggestExpense';
import { BUCKET_LABEL } from '@/features/transactions/labels';
import {
  createExpense,
  createIncome,
  getTransactionFormContext,
  parseExpenseDraft,
  parseIncomeDraft,
  PAYMENT_METHOD_OPTIONS,
  updateExpense,
  updateIncome,
  type ExpenseDraft,
  type IncomeDraft,
  type TransactionFieldErrors,
  type TransactionFormContext,
} from '@/features/transactions/transactionService';
import { formatRupiah } from '@/lib/currency';
import { toLocalDateKey } from '@/lib/dates';
import type {
  AllocationBucket,
  IncomeAllocation,
  PaymentMethod,
  Transaction,
} from '@/types/domain';

type ReadyContext = Extract<TransactionFormContext, { status: 'ready' }>;

export interface TransactionFormSheetProps {
  kind: 'create' | 'edit';
  /** Required when kind is "create". */
  createType?: 'income' | 'expense';
  /** Required when kind is "edit". */
  transactionId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function FormError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger-strong"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>{message}</p>
    </div>
  );
}

function FormActions({
  saving,
  blocked = false,
  onCancel,
  submitLabel,
}: {
  saving: boolean;
  blocked?: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <div className="mt-2 flex flex-col gap-3 border-t border-divider pt-5 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={onCancel} disabled={saving}>
        Batal
      </Button>
      <Button
        type="submit"
        loading={saving}
        disabled={!saving && blocked}
        iconLeft={!saving ? <Save aria-hidden="true" className="size-4" /> : undefined}
      >
        {submitLabel}
      </Button>
    </div>
  );
}

function AllocationPreview({ amount, title }: { amount: number | null; title: string }) {
  const preview = amount !== null && amount > 0 ? allocateIncome(amount) : null;
  return (
    <div
      className="rounded-[var(--radius-card)] border border-divider bg-background p-4"
      aria-live="polite"
    >
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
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
            Total ketiganya selalu sama persis dengan nominal pemasukan. Tabungan di atas masih
            berupa rencana sampai kamu sisihkan.
          </p>
        </>
      ) : (
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary-strong">
          Masukkan nominal untuk melihat pembagian 50/30/20-nya. Persentase terkunci dan tidak bisa
          diubah.
        </p>
      )}
    </div>
  );
}

interface IncomeFormProps {
  context: ReadyContext;
  existing?: Transaction;
  existingAllocation?: IncomeAllocation;
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
}

function IncomeForm({
  context,
  existing,
  existingAllocation,
  saving,
  onSavingChange,
  onSaved,
  onCancel,
}: IncomeFormProps) {
  const [amount, setAmount] = useState<number | null>(existing?.amount ?? null);
  const [sourceId, setSourceId] = useState(existing?.incomeSourceId ?? '');
  const [description, setDescription] = useState(existing?.title ?? '');
  const [dateKey, setDateKey] = useState(() =>
    existing ? toLocalDateKey(new Date(existing.occurredAt)) : toLocalDateKey(new Date()),
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<TransactionFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const confirmedSavings = existingAllocation
    ? Math.min(existingAllocation.confirmedSavingsAmount, existingAllocation.savingsAmount)
    : 0;
  const preview = amount !== null && amount > 0 ? allocateIncome(amount) : null;
  const savingsTooLow = preview !== null && confirmedSavings > preview.savings;

  function clearError(field: keyof TransactionFieldErrors) {
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous));
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const draft: IncomeDraft = { amount, sourceId, description, dateKey, note };
    const validation = parseIncomeDraft(draft);
    if (!validation.success) {
      setErrors(validation.errors);
      setFormError(null);
      return;
    }
    if (savingsTooLow) {
      setFormError(
        'Rencana tabungan baru lebih kecil dari tabungan yang sudah dikonfirmasi. Naikkan nominal atau selesaikan koreksi tabungan dulu.',
      );
      return;
    }

    submittingRef.current = true;
    onSavingChange(true);
    setErrors({});
    setFormError(null);
    try {
      if (existing) {
        await updateIncome(existing.id, validation.data);
        onSaved('Perubahan pemasukan disimpan. Anggaran diperbarui.');
      } else {
        await createIncome(validation.data);
        onSaved('Pemasukan tercatat. Anggaran diperbarui.');
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Pemasukan gagal disimpan.');
    } finally {
      submittingRef.current = false;
      onSavingChange(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
      {existing && confirmedSavings > 0 ? (
        <p className="flex items-start gap-2.5 rounded-[var(--radius-button)] border border-savings/30 bg-savings-soft px-4 py-3 text-sm leading-relaxed text-savings-strong">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            Tabungan yang sudah dikonfirmasi: {formatRupiah(confirmedSavings)}. Rencana tabungan
            baru tidak boleh lebih kecil dari angka ini.
          </span>
        </p>
      ) : null}

      <RupiahInput
        label="Nominal pemasukan"
        autoFocus
        value={amount}
        onChange={(value) => {
          setAmount(value);
          clearError('amount');
        }}
        error={errors.amount}
      />

      <Select
        label="Sumber pemasukan"
        value={sourceId}
        onChange={(event) => {
          setSourceId(event.target.value);
          clearError('sourceId');
        }}
        error={errors.sourceId}
      >
        <option value="">Pilih sumber pemasukan</option>
        {context.sources.map((source) => (
          <option key={source.id} value={source.id}>
            {source.name}
          </option>
        ))}
      </Select>

      <Input
        label="Keterangan"
        placeholder="Contoh: Uang saku Desember"
        value={description}
        onChange={(event) => {
          setDescription(event.target.value);
          clearError('description');
        }}
        error={errors.description}
      />

      <Input
        label="Tanggal pemasukan"
        type="date"
        value={dateKey}
        onChange={(event) => {
          setDateKey(event.target.value);
          clearError('dateKey');
        }}
        error={errors.dateKey}
      />

      <Input
        label="Catatan"
        optionalLabel="Opsional"
        placeholder="Tambahan singkat (opsional)"
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
          clearError('note');
        }}
        error={errors.note}
      />

      <AllocationPreview
        amount={amount}
        title={existing ? 'Pratinjau pembagian baru' : 'Pratinjau pembagian'}
      />

      {savingsTooLow && preview ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger-strong"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            Rencana tabungan baru ({formatRupiah(preview.savings)}) lebih kecil dari tabungan yang
            sudah dikonfirmasi ({formatRupiah(confirmedSavings)}). Naikkan nominal atau selesaikan
            koreksi tabungan dulu.
          </span>
        </p>
      ) : null}

      {formError ? <FormError message={formError} /> : null}

      <FormActions
        saving={saving}
        blocked={savingsTooLow}
        onCancel={onCancel}
        submitLabel={existing ? 'Simpan perubahan' : 'Simpan pemasukan'}
      />
    </form>
  );
}

interface ExpenseFormProps {
  context: ReadyContext;
  existing?: Transaction;
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
}

function ExpenseForm({
  context,
  existing,
  saving,
  onSavingChange,
  onSaved,
  onCancel,
}: ExpenseFormProps) {
  const [amount, setAmount] = useState<number | null>(existing?.amount ?? null);
  const [description, setDescription] = useState(existing?.title ?? '');
  const [allocation, setAllocation] = useState<AllocationBucket | null>(
    existing?.allocation ?? null,
  );
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '');
  const [dateKey, setDateKey] = useState(() =>
    existing ? toLocalDateKey(new Date(existing.occurredAt)) : toLocalDateKey(new Date()),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>(
    existing?.paymentMethod ?? '',
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<TransactionFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const modeCategories = useMemo(
    () => context.categories.filter((category) => category.mode === context.mode),
    [context.categories, context.mode],
  );

  const categoryOptions = useMemo(
    () =>
      context.categories.filter(
        (category) =>
          category.allocation === allocation &&
          (category.mode === context.mode || category.id === existing?.categoryId),
      ),
    [context.categories, context.mode, allocation, existing?.categoryId],
  );

  const suggestion = useMemo(
    () => suggestExpense(description, context.mode, modeCategories),
    [description, context.mode, modeCategories],
  );
  const showSuggestion = description.trim().length >= 3 && allocation === null && categoryId === '';

  function clearError(field: keyof TransactionFieldErrors) {
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous));
    if (formError) setFormError(null);
  }

  function handleAllocationChange(next: AllocationBucket) {
    setAllocation(next);
    setErrors((previous) => ({
      ...previous,
      allocation: undefined,
      ...(categoryId !== '' ? { categoryId: undefined } : {}),
    }));
    if (formError) setFormError(null);
    if (categoryId !== '') {
      const stillValid = context.categories.some(
        (category) =>
          category.id === categoryId &&
          category.allocation === next &&
          (category.mode === context.mode || category.id === existing?.categoryId),
      );
      if (!stillValid) setCategoryId('');
    }
  }

  function applySuggestion(target: SuggestionTarget) {
    setAllocation(target.allocation);
    setCategoryId(target.categoryId ?? '');
    setErrors((previous) => ({ ...previous, allocation: undefined, categoryId: undefined }));
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const draft: ExpenseDraft = {
      amount,
      description,
      allocation,
      categoryId,
      dateKey,
      paymentMethod,
      note,
    };
    const validation = parseExpenseDraft(draft);
    if (!validation.success) {
      setErrors(validation.errors);
      setFormError(null);
      return;
    }

    submittingRef.current = true;
    onSavingChange(true);
    setErrors({});
    setFormError(null);
    try {
      if (existing) {
        await updateExpense(existing.id, validation.data);
        onSaved('Perubahan pengeluaran disimpan. Anggaran diperbarui.');
      } else {
        await createExpense(validation.data);
        onSaved('Pengeluaran tercatat. Anggaran diperbarui.');
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Pengeluaran gagal disimpan.');
    } finally {
      submittingRef.current = false;
      onSavingChange(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
      <RupiahInput
        label="Nominal pengeluaran"
        autoFocus
        value={amount}
        onChange={(value) => {
          setAmount(value);
          clearError('amount');
        }}
        error={errors.amount}
      />

      <div className="flex flex-col gap-4">
        <Input
          label="Keterangan"
          placeholder="Contoh: Makan siang sekolah"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            clearError('description');
          }}
          error={errors.description}
        />

        {showSuggestion && suggestion.kind === 'suggestion' ? (
          <div className="flex flex-col gap-2.5 rounded-[var(--radius-button)] border border-primary/25 bg-primary-soft/60 px-4 py-3 text-sm">
            <p className="flex items-start gap-2 leading-relaxed text-ink">
              <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-strong" />
              <span>
                Saran dari keterangan:{' '}
                <span className="font-medium">
                  {BUCKET_LABEL[suggestion.target.allocation]}
                  {suggestion.target.categoryName ? ` · ${suggestion.target.categoryName}` : ''}
                </span>
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => applySuggestion(suggestion.target)}
              >
                Terapkan saran
              </Button>
              <span className="text-xs leading-relaxed text-ink-secondary-strong">
                Opsional. Kamu tetap bisa mengubah jenis dan kategori.
              </span>
            </div>
          </div>
        ) : null}

        {showSuggestion && suggestion.kind === 'ambiguous' ? (
          <p className="flex items-start gap-2 rounded-[var(--radius-button)] border border-divider bg-background px-4 py-3 text-sm leading-relaxed text-ink-secondary-strong">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Keterangan ini cocok dengan beberapa jenis. Pilih jenis dan kategori sendiri.
            </span>
          </p>
        ) : null}
      </div>

      <fieldset aria-describedby={errors.allocation ? 'galat-jenis-pengeluaran' : undefined}>
        <legend className="mb-2 text-sm font-medium text-ink">Jenis pengeluaran</legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <ChoiceCard
            name="expense-allocation"
            value="needs"
            checked={allocation === 'needs'}
            onChange={(value) => handleAllocationChange(value as AllocationBucket)}
            title="Kebutuhan"
            description="Wajib dan penting."
            className="p-3.5 sm:p-4"
          />
          <ChoiceCard
            name="expense-allocation"
            value="wants"
            checked={allocation === 'wants'}
            onChange={(value) => handleAllocationChange(value as AllocationBucket)}
            title="Keinginan"
            description="Opsional dan bisa ditunda."
            className="p-3.5 sm:p-4"
          />
        </div>
        {errors.allocation ? (
          <p
            id="galat-jenis-pengeluaran"
            role="alert"
            className="mt-2 flex items-start gap-1.5 text-sm text-danger-strong"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{errors.allocation}</span>
          </p>
        ) : null}
      </fieldset>

      <Select
        label="Kategori"
        value={categoryId}
        disabled={allocation === null}
        onChange={(event) => {
          setCategoryId(event.target.value);
          clearError('categoryId');
        }}
        error={errors.categoryId}
        hint={
          allocation === null ? 'Pilih jenis pengeluaran dulu untuk melihat kategori.' : undefined
        }
      >
        <option value="">{allocation === null ? 'Pilih jenis dulu' : 'Pilih kategori'}</option>
        {categoryOptions.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>

      <Input
        label="Tanggal pengeluaran"
        type="date"
        value={dateKey}
        onChange={(event) => {
          setDateKey(event.target.value);
          clearError('dateKey');
        }}
        error={errors.dateKey}
      />

      <Select
        label="Metode pembayaran"
        optionalLabel="Opsional"
        value={paymentMethod}
        onChange={(event) => {
          setPaymentMethod(event.target.value as PaymentMethod | '');
          clearError('paymentMethod');
        }}
        error={errors.paymentMethod}
      >
        <option value="">Tidak dicatat</option>
        {PAYMENT_METHOD_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>

      <Input
        label="Catatan"
        optionalLabel="Opsional"
        placeholder="Tambahan singkat (opsional)"
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
          clearError('note');
        }}
        error={errors.note}
      />

      {formError ? <FormError message={formError} /> : null}

      <FormActions
        saving={saving}
        onCancel={onCancel}
        submitLabel={existing ? 'Simpan perubahan' : 'Simpan pengeluaran'}
      />
    </form>
  );
}

/**
 * Create/edit sheet for income and expenses. Loads catalogs for the current mode
 * (plus the original category/source when editing an older record) and only
 * persists after local Zod validation passes. A ref guard makes double-submit
 * a no-op even before React re-renders the loading button.
 */
export function TransactionFormSheet({
  kind,
  createType,
  transactionId,
  onClose,
  onSaved,
}: TransactionFormSheetProps) {
  const [saving, setSaving] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const lookupId = kind === 'edit' ? (transactionId ?? '') : '';
  const queryKey = `${retryKey}:${lookupId}`;
  const [state, setState] = useState<{
    key: string;
    context?: TransactionFormContext;
    error?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTransactionFormContext(kind === 'edit' ? transactionId : undefined)
      .then((context) => {
        if (cancelled) return;
        setState({ key: queryKey, context });
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setState({
          key: queryKey,
          error: cause instanceof Error ? cause.message : 'Formulir gagal dimuat.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [kind, transactionId, queryKey]);

  const current = state?.key === queryKey ? state : null;
  const context = current?.context;
  const existing = context?.status === 'ready' ? context.existing : undefined;

  const defaultTitle =
    kind === 'create'
      ? createType === 'income'
        ? 'Catat pemasukan'
        : 'Catat pengeluaran'
      : existing
        ? existing.type === 'income'
          ? 'Ubah pemasukan'
          : 'Ubah pengeluaran'
        : 'Ubah transaksi';

  const title = context?.status === 'not_found' ? 'Transaksi tidak ditemukan' : defaultTitle;
  const description =
    context?.status === 'not_found'
      ? 'Transaksi ini mungkin sudah dihapus atau tautannya tidak valid.'
      : existing
        ? 'Ubah catatan lalu simpan. Ringkasan anggaran dihitung ulang otomatis.'
        : kind === 'create' && createType === 'income'
          ? 'Pemasukan langsung dibagi tetap 50% kebutuhan, 30% keinginan, 20% tabungan.'
          : 'Catat pengeluaran dengan keterangan agar kamu tahu ke mana uangnya pergi.';

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      title={title}
      description={description}
      className="sm:w-[min(92vw,30rem)]"
    >
      {!current ? (
        <p className="py-4 text-sm text-ink-secondary-strong" aria-busy="true">
          Menyiapkan formulir…
        </p>
      ) : null}

      {current?.error ? (
        <div className="flex flex-col gap-4 pt-2">
          <FormError message={current.error} />
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Tutup
            </Button>
            <Button onClick={() => setRetryKey((key) => key + 1)}>Coba lagi</Button>
          </div>
        </div>
      ) : null}

      {context?.status === 'not_found' ? (
        <div className="pt-2">
          <Button variant="secondary" fullWidth onClick={onClose}>
            Tutup
          </Button>
        </div>
      ) : null}

      {context?.status === 'ready' ? (
        existing ? (
          existing.type === 'income' ? (
            <IncomeForm
              context={context}
              existing={existing}
              existingAllocation={context.existingAllocation}
              saving={saving}
              onSavingChange={setSaving}
              onSaved={onSaved}
              onCancel={onClose}
            />
          ) : (
            <ExpenseForm
              context={context}
              existing={existing}
              saving={saving}
              onSavingChange={setSaving}
              onSaved={onSaved}
              onCancel={onClose}
            />
          )
        ) : createType === 'income' ? (
          <IncomeForm
            context={context}
            saving={saving}
            onSavingChange={setSaving}
            onSaved={onSaved}
            onCancel={onClose}
          />
        ) : (
          <ExpenseForm
            context={context}
            saving={saving}
            onSavingChange={setSaving}
            onSaved={onSaved}
            onCancel={onClose}
          />
        )
      ) : null}
    </Sheet>
  );
}
