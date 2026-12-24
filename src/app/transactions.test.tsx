import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router/router';
import { getDb } from '@/db/database';
import { switchFinancialMode } from '@/features/settings/settingsService';
import { createExpense, createIncome } from '@/features/transactions/transactionService';
import { formatRupiah } from '@/lib/currency';
import { toLocalDateKey } from '@/lib/dates';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';

/** Intl uses a no-break space before the digits; Testing Library normalizes it to a plain space. */
function rp(amount: number) {
  return formatRupiah(amount).replace(/\u00a0/g, ' ');
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { router, ...render(<RouterProvider router={router} />) };
}

const todayKey = () => toLocalDateKey(new Date());

async function seedStudentWithIncome(amount = 1_000_000) {
  await seedOnboarding({
    mode: 'student',
    periodType: 'monthly',
    firstIncome: {
      amount,
      sourceId: 'src:student:uang-saku-bulanan',
      description: 'Uang saku bulanan',
      dateKey: todayKey(),
    },
  });
}

function submitTwice(button: HTMLElement) {
  fireEvent.click(button);
  fireEvent.click(button);
}

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  await getDb().delete();
});

describe('transaction forms', () => {
  it('quick-adds an expense from Beranda: validates, applies the optional suggestion, saves once, and refreshes the dashboard', async () => {
    const user = userEvent.setup();
    await seedStudentWithIncome();
    const { router } = renderAt('/');

    await screen.findByRole('heading', { level: 1, name: 'Ringkasan uang sakumu' });
    await user.click(screen.getByRole('button', { name: 'Catat transaksi baru' }));
    const quickAdd = screen.getByRole('dialog', { name: 'Catat apa hari ini?' });
    await user.click(within(quickAdd).getByRole('button', { name: /Catat pengeluaran/ }));

    expect(router.state.location.pathname).toBe('/transaksi');
    expect(router.state.location.search).toBe('?aksi=pengeluaran');
    const dialog = await screen.findByRole('dialog', { name: 'Catat pengeluaran' });
    const submit = await within(dialog).findByRole('button', { name: 'Simpan pengeluaran' });

    // Invalid data cannot be saved.
    await user.click(submit);
    expect(within(dialog).getByText('Masukkan nominal pengeluaran.')).toBeInTheDocument();
    expect(within(dialog).getByText('Ceritakan pengeluaran ini untuk apa.')).toBeInTheDocument();
    expect(within(dialog).getByText('Pilih jenis pengeluaran.')).toBeInTheDocument();
    expect(await getDb().transactions.where('type').equals('expense').count()).toBe(0);

    // Filling the form: amount, description, and the optional deterministic suggestion.
    const amountInput = within(dialog).getByLabelText('Nominal pengeluaran');
    await user.type(amountInput, '25000');
    expect(amountInput).toHaveValue('25.000');

    const categorySelect = within(dialog).getByLabelText('Kategori');
    expect(categorySelect).toBeDisabled();

    await user.type(within(dialog).getByLabelText('Keterangan'), 'Makan siang sekolah');
    expect(within(dialog).getByText(/Saran dari keterangan/)).toBeInTheDocument();
    expect(within(dialog).getByText('Kebutuhan · Makan sekolah')).toBeInTheDocument();

    const needsRadio = within(dialog).getByRole('radio', { name: /Kebutuhan/ });
    expect(needsRadio).not.toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Terapkan saran' }));
    expect(needsRadio).toBeChecked();
    expect(categorySelect).toBeEnabled();
    expect(categorySelect).toHaveValue('cat:student:needs:makan-sekolah');
    // Suggestions are optional: the user can still change the choice afterwards.
    expect(within(dialog).getByRole('radio', { name: /Keinginan/ })).not.toBeChecked();

    await user.selectOptions(within(dialog).getByLabelText(/Metode pembayaran/), 'cash');
    await user.type(within(dialog).getByLabelText(/Catatan/), 'Di kantin');

    // Double submission must not duplicate the record.
    submitTwice(submit);

    // Back on Beranda with a refreshed derived summary and a success banner.
    await screen.findByRole('heading', { level: 1, name: 'Ringkasan uang sakumu' });
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('');
    expect(await screen.findByText(rp(775_000))).toBeInTheDocument();
    expect(screen.getByText(rp(475_000))).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Pengeluaran tercatat. Anggaran diperbarui.',
    );

    const expenses = await getDb().transactions.where('type').equals('expense').toArray();
    expect(expenses).toHaveLength(1);
    expect(expenses[0]).toMatchObject({
      amount: 25_000,
      title: 'Makan siang sekolah',
      allocation: 'needs',
      categoryId: 'cat:student:needs:makan-sekolah',
      paymentMethod: 'cash',
      note: 'Di kantin',
    });
  });

  it('honestly marks a conflicting description as ambiguous instead of guessing', async () => {
    const user = userEvent.setup();
    await seedOnboarding({ mode: 'student', firstIncome: null });
    renderAt('/transaksi?aksi=pengeluaran');

    const dialog = await screen.findByRole('dialog', { name: 'Catat pengeluaran' });
    await within(dialog).findByRole('button', { name: 'Simpan pengeluaran' });

    await user.type(within(dialog).getByLabelText('Keterangan'), 'Jajan di kantin');

    expect(
      within(dialog).getByText(
        'Keterangan ini cocok dengan beberapa jenis. Pilih jenis dan kategori sendiri.',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: 'Terapkan saran' }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: /Kebutuhan/ })).not.toBeChecked();
    expect(within(dialog).getByRole('radio', { name: /Keinginan/ })).not.toBeChecked();

    // Manual choice reveals only the categories of the chosen bucket.
    await user.click(within(dialog).getByRole('radio', { name: /Keinginan/ }));
    const categorySelect = within(dialog).getByLabelText('Kategori');
    const optionLabels = within(categorySelect)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(optionLabels).toContain('Gaming');
    expect(optionLabels).not.toContain('Makan sekolah');
  });

  it('creates income with live fixed-allocation preview, saves once, and shows it in history', async () => {
    const user = userEvent.setup();
    await seedOnboarding({ mode: 'student', firstIncome: null });
    const { router } = renderAt('/transaksi?aksi=pemasukan');

    const dialog = await screen.findByRole('dialog', { name: 'Catat pemasukan' });
    const submit = await within(dialog).findByRole('button', { name: 'Simpan pemasukan' });

    await user.click(submit);
    expect(within(dialog).getByText('Masukkan nominal pemasukan.')).toBeInTheDocument();
    expect(within(dialog).getByText('Pilih sumber pemasukan.')).toBeInTheDocument();
    expect(within(dialog).getByText('Tulis keterangan pemasukan ini.')).toBeInTheDocument();
    expect(await getDb().transactions.count()).toBe(0);

    await user.type(within(dialog).getByLabelText('Nominal pemasukan'), '100000');
    expect(within(dialog).getByText(rp(50_000))).toBeInTheDocument();
    expect(within(dialog).getByText(rp(30_000))).toBeInTheDocument();
    expect(within(dialog).getByText(rp(20_000))).toBeInTheDocument();
    expect(within(dialog).getByText(rp(80_000))).toBeInTheDocument();
    // The percentages are explanatory only, never editable inputs.
    expect(within(dialog).queryAllByRole('slider')).toHaveLength(0);

    await user.selectOptions(
      within(dialog).getByLabelText('Sumber pemasukan'),
      'Uang saku mingguan',
    );
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Uang saku mingguan');
    submitTwice(submit);

    expect(await screen.findByRole('button', { name: /Uang saku mingguan/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/transaksi');
    expect(router.state.location.search).toBe('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Pemasukan tercatat. Anggaran diperbarui.',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Hari ini' })).toBeInTheDocument();

    const incomes = await getDb().transactions.where('type').equals('income').toArray();
    expect(incomes).toHaveLength(1);
    expect(incomes[0]).toMatchObject({
      amount: 100_000,
      title: 'Uang saku mingguan',
      incomeSourceId: 'src:student:uang-saku-mingguan',
    });
    const allocations = await getDb().allocations.toArray();
    expect(allocations).toHaveLength(1);
    expect(allocations[0]).toMatchObject({
      incomeTransactionId: incomes[0]!.id,
      needsAmount: 50_000,
      wantsAmount: 30_000,
      savingsAmount: 20_000,
      pendingSavingsAmount: 20_000,
      confirmedSavingsAmount: 0,
    });
  });

  it('keeps an old-mode expense editable with its original label after switching modes', async () => {
    const user = userEvent.setup();
    await seedStudentWithIncome();
    const created = await createExpense({
      amount: 25_000,
      description: 'Makan siang sekolah',
      allocation: 'needs',
      categoryId: 'cat:student:needs:makan-sekolah',
      dateKey: todayKey(),
    });
    await switchFinancialMode('income');
    renderAt(`/transaksi?ubah=${created.id}`);

    const dialog = await screen.findByRole('dialog', { name: 'Ubah pengeluaran' });
    const submit = await within(dialog).findByRole('button', { name: 'Simpan perubahan' });
    const categorySelect = within(dialog).getByLabelText('Kategori');
    expect(categorySelect).toHaveValue('cat:student:needs:makan-sekolah');
    const optionLabels = within(categorySelect)
      .getAllByRole('option')
      .map((option) => option.textContent);
    // Original student category stays available alongside the new income-mode catalog.
    expect(optionLabels).toContain('Makan sekolah');
    expect(optionLabels).toContain('Utilitas');
    expect(optionLabels).not.toContain('Perlengkapan sekolah');

    const amountInput = within(dialog).getByLabelText('Nominal pengeluaran');
    await user.clear(amountInput);
    await user.type(amountInput, '30000');
    await user.click(submit);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent(
      'Perubahan pengeluaran disimpan. Anggaran diperbarui.',
    );
    expect(await screen.findByRole('button', { name: /Makan siang sekolah/ })).toBeInTheDocument();
    expect((await getDb().transactions.get(created.id))?.amount).toBe(30_000);
    expect((await getDb().transactions.get(created.id))?.categoryId).toBe(
      'cat:student:needs:makan-sekolah',
    );
  });

  it('closes the create form without saving and returns to where quick-add started', async () => {
    const user = userEvent.setup();
    await seedOnboarding({ mode: 'student', firstIncome: null });
    const { router } = renderAt('/');

    await screen.findByText('Belum ada catatan keuangan.');
    await user.click(screen.getByRole('button', { name: 'Catat transaksi baru' }));
    const quickAdd = screen.getByRole('dialog', { name: 'Catat apa hari ini?' });
    await user.click(within(quickAdd).getByRole('button', { name: /Catat pengeluaran/ }));

    expect(await screen.findByRole('dialog', { name: 'Catat pengeluaran' })).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Simpan pengeluaran' });
    await user.click(screen.getByRole('button', { name: 'Batal' }));

    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await getDb().transactions.count()).toBe(0);
  });
});

describe('transaction history and detail', () => {
  async function seedHistory() {
    await seedStudentWithIncome(1_000_000);
    await createExpense({
      amount: 25_000,
      description: 'Makan siang sekolah',
      allocation: 'needs',
      categoryId: 'cat:student:needs:makan-sekolah',
      dateKey: todayKey(),
    });
    await createExpense({
      amount: 45_000,
      description: 'Nonton bioskop',
      allocation: 'wants',
      categoryId: 'cat:student:wants:hiburan',
      dateKey: todayKey(),
    });
    await createIncome({
      amount: 200_000,
      sourceId: 'src:student:uang-saku-mingguan',
      description: 'Uang saku mingguan',
      dateKey: todayKey(),
    });
  }

  it('searches, filters, resets, and shows an honest no-match state', async () => {
    const user = userEvent.setup();
    await seedHistory();
    renderAt('/transaksi');

    await screen.findByRole('heading', { level: 1, name: 'Transaksi' });
    expect(await screen.findByRole('button', { name: /Makan siang sekolah/ })).toBeInTheDocument();
    expect(screen.getByText('4 transaksi tercatat')).toBeInTheDocument();

    // Search by description.
    await user.type(screen.getByLabelText('Cari transaksi'), 'bioskop');
    expect(screen.getByRole('button', { name: /Nonton bioskop/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Makan siang sekolah/ })).not.toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1 dari 4 transaksi')).toBeInTheDocument();

    // No match is distinct from "no transactions yet".
    await user.clear(screen.getByLabelText('Cari transaksi'));
    await user.type(screen.getByLabelText('Cari transaksi'), 'tidak ada yang cocok');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Tidak ada transaksi yang cocok' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Belum ada transaksi' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tampilkan semua transaksi' }));
    expect(screen.getByText('4 transaksi tercatat')).toBeInTheDocument();

    // Type filter hides income; then allocation narrows expenses.
    await user.selectOptions(screen.getByLabelText('Jenis transaksi'), 'expense');
    expect(screen.getByText('Menampilkan 2 dari 4 transaksi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Uang saku bulanan/ })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Amplop pengeluaran'), 'wants');
    expect(screen.getByRole('button', { name: /Nonton bioskop/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Makan siang sekolah/ })).not.toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1 dari 4 transaksi')).toBeInTheDocument();

    // Category filter combined with allocation, then reset.
    await user.selectOptions(screen.getByLabelText('Kategori pengeluaran'), 'Hiburan');
    expect(screen.getByText('Menampilkan 1 dari 4 transaksi')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Kategori pengeluaran'), 'Semua kategori');
    await user.click(screen.getByRole('button', { name: 'Hapus filter' }));
    expect(screen.getByText('4 transaksi tercatat')).toBeInTheDocument();

    // Date filters are inclusive local date keys.
    fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '2099-01-01' } });
    expect(
      screen.getByRole('heading', { level: 2, name: 'Tidak ada transaksi yang cocok' }),
    ).toBeInTheDocument();
  });

  it('opens detail, edits income with recalculated allocation, and shows the fixed split', async () => {
    const user = userEvent.setup();
    await seedHistory();
    renderAt('/transaksi');

    await screen.findByRole('heading', { level: 1, name: 'Transaksi' });
    await user.click(await screen.findByRole('button', { name: /Uang saku bulanan/ }));

    const detail = await screen.findByRole('dialog', { name: 'Detail transaksi' });
    expect(await within(detail).findByText('Rp 500.000')).toBeInTheDocument();
    expect(within(detail).getByText('Rp 300.000')).toBeInTheDocument();
    // Rencana tabungan and "Belum disisihkan" are both Rp 200.000 because nothing is confirmed yet.
    expect(within(detail).getAllByText('Rp 200.000')).toHaveLength(2);
    expect(within(detail).getByText('Alokasi tetap 50/30/20')).toBeInTheDocument();
    expect(within(detail).getByText('Sudah disisihkan')).toBeInTheDocument();
    expect(within(detail).getByText('Belum disisihkan')).toBeInTheDocument();

    await user.click(within(detail).getByRole('button', { name: 'Ubah' }));
    expect(await screen.findByRole('dialog', { name: 'Ubah pemasukan' })).toBeInTheDocument();
    const amountInput = await screen.findByLabelText('Nominal pemasukan');
    expect(amountInput).toHaveValue('1.000.000');
    expect(screen.getByLabelText('Sumber pemasukan')).toHaveValue('src:student:uang-saku-bulanan');
    expect(screen.getByLabelText('Keterangan')).toHaveValue('Uang saku bulanan');

    await user.clear(amountInput);
    await user.type(amountInput, '2000000');
    // Preview for the revised amount.
    expect(screen.getByText('Rp 1.000.000')).toBeInTheDocument();
    expect(screen.getByText('Rp 600.000')).toBeInTheDocument();
    expect(screen.getByText('Rp 400.000')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simpan perubahan' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent(
      'Perubahan pemasukan disimpan. Anggaran diperbarui.',
    );

    // Reopen detail: allocation was recalculated atomically.
    await user.click(await screen.findByRole('button', { name: /Uang saku bulanan/ }));
    const updatedDetail = await screen.findByRole('dialog', { name: 'Detail transaksi' });
    expect(await within(updatedDetail).findByText('Rp 1.000.000')).toBeInTheDocument();
    expect(within(updatedDetail).getByText('Rp 600.000')).toBeInTheDocument();
    // Rencana tabungan and "Belum disisihkan" are both Rp 400.000.
    expect(within(updatedDetail).getAllByText('Rp 400.000')).toHaveLength(2);

    const stored = await getDb().transactions.toArray();
    const income = stored.find((item) => item.title === 'Uang saku bulanan');
    expect(income?.amount).toBe(2_000_000);
    const allocation = await getDb()
      .allocations.where('incomeTransactionId')
      .equals(income!.id)
      .first();
    expect(allocation).toMatchObject({
      needsAmount: 1_000_000,
      wantsAmount: 600_000,
      savingsAmount: 400_000,
      pendingSavingsAmount: 400_000,
    });
    expect(await getDb().transactions.count()).toBe(4);
    expect(await getDb().allocations.count()).toBe(2);
  });

  it('edits an expense, confirms deletion, and restores it with Undo', async () => {
    const user = userEvent.setup();
    await seedHistory();
    renderAt('/transaksi');

    await screen.findByRole('heading', { level: 1, name: 'Transaksi' });
    await user.click(await screen.findByRole('button', { name: /Nonton bioskop/ }));

    const detail = await screen.findByRole('dialog', { name: 'Detail transaksi' });
    expect(await within(detail).findByText('Hiburan')).toBeInTheDocument();

    // Edit the expense.
    await user.click(within(detail).getByRole('button', { name: 'Ubah' }));
    expect(await screen.findByRole('dialog', { name: 'Ubah pengeluaran' })).toBeInTheDocument();
    const amountInput = await screen.findByLabelText('Nominal pengeluaran');
    expect(amountInput).toHaveValue('45.000');
    expect(screen.getByRole('radio', { name: /Keinginan/ })).toBeChecked();
    expect(screen.getByLabelText('Kategori')).toHaveValue('cat:student:wants:hiburan');

    await user.clear(amountInput);
    await user.type(amountInput, '50000');
    const descriptionInput = screen.getByLabelText('Keterangan');
    await user.clear(descriptionInput);
    await user.type(descriptionInput, 'Nonton bioskop bareng');
    await user.click(screen.getByRole('button', { name: 'Simpan perubahan' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent(
      'Perubahan pengeluaran disimpan. Anggaran diperbarui.',
    );
    const editedRow = await screen.findByRole('button', { name: /Nonton bioskop bareng/ });
    expect(editedRow).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Nonton bioskop(?! bareng)/ }),
    ).not.toBeInTheDocument();

    // Delete requires explicit confirmation; Batal keeps the record.
    await user.click(editedRow);
    const detailAgain = await screen.findByRole('dialog', { name: 'Detail transaksi' });
    await within(detailAgain).findByText('Nonton bioskop bareng');
    await user.click(within(detailAgain).getByRole('button', { name: 'Hapus' }));
    expect(
      within(detailAgain).getByRole('heading', { name: 'Hapus transaksi ini?' }),
    ).toBeInTheDocument();
    await user.click(within(detailAgain).getByRole('button', { name: 'Batal' }));
    expect(
      within(detailAgain).queryByRole('heading', { name: 'Hapus transaksi ini?' }),
    ).not.toBeInTheDocument();
    expect(
      await getDb()
        .transactions.filter((item) => !item.deletedAt)
        .count(),
    ).toBe(4);

    await user.click(within(detailAgain).getByRole('button', { name: 'Hapus' }));
    await user.click(within(detailAgain).getByRole('button', { name: 'Ya, hapus' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Nonton bioskop bareng/ }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: /Nonton bioskop/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Transaksi dihapus.');
    expect(screen.getByText('3 transaksi tercatat')).toBeInTheDocument();

    const deleted = (await getDb().transactions.toArray()).find(
      (item) => item.title === 'Nonton bioskop bareng',
    );
    expect(deleted?.deletedAt).toBeTruthy();
    expect(deleted).toMatchObject({ amount: 50_000, allocation: 'wants' });

    // Undo restores the transaction and refreshes the mounted history list.
    await user.click(screen.getByRole('button', { name: 'Urungkan' }));
    expect(
      await screen.findByRole('button', { name: /Nonton bioskop bareng/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Transaksi dikembalikan.');
    expect(screen.getByText('4 transaksi tercatat')).toBeInTheDocument();
    const restored = await getDb().transactions.get(deleted!.id);
    expect(restored?.deletedAt).toBeUndefined();
  });

  it('shows more history rows on demand instead of rendering everything at once', async () => {
    const user = userEvent.setup();
    await seedOnboarding({ mode: 'student', firstIncome: null });
    const base = Date.now();
    const rows = Array.from({ length: 32 }, (_, index) => {
      const occurredAt = new Date(base - index * 60_000).toISOString();
      return {
        id: crypto.randomUUID(),
        type: 'expense' as const,
        amount: 1_000 + index,
        title: `Pengeluaran ${String(index + 1).padStart(2, '0')}`,
        allocation: 'needs' as const,
        categoryId: 'cat:student:needs:makan-sekolah',
        occurredAt,
        createdAt: occurredAt,
        updatedAt: occurredAt,
      };
    });
    await getDb().transactions.bulkAdd(rows);
    renderAt('/transaksi');

    expect(await screen.findByRole('button', { name: /Pengeluaran 01/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Pengeluaran \d{2}/ })).toHaveLength(30);
    expect(screen.getByText('32 transaksi tercatat')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tampilkan lebih banyak (2 lagi)' }));
    expect(screen.getAllByRole('button', { name: /^Pengeluaran \d{2}/ })).toHaveLength(32);
    expect(
      screen.queryByRole('button', { name: /Tampilkan lebih banyak/ }),
    ).not.toBeInTheDocument();
  });

  it('shows honest not-found states for stale links', async () => {
    await seedStudentWithIncome();
    renderAt('/transaksi?lihat=tidak-ada');
    expect(
      await screen.findByRole('dialog', { name: 'Transaksi tidak ditemukan' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Transaksi ini mungkin sudah dihapus atau tautannya tidak valid.'),
    ).toBeInTheDocument();
  });
});
