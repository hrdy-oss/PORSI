import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router/router';
import { getDb } from '@/db/database';
import { getProfile } from '@/repositories/profileRepository';
import { getSettings } from '@/repositories/settingsRepository';
import { getReminders } from '@/repositories/reminderRepository';
import { listOpeningCash } from '@/repositories/openingCashRepository';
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

beforeEach(async () => {
  await freshDatabase();
});

afterEach(async () => {
  await getDb().delete();
});

describe('onboarding flow', () => {
  it('redirects a first-time visitor from Beranda to onboarding', async () => {
    const { router } = renderAt('/');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Uangmu, dibagi dengan porsi yang jelas.',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/onboarding');
    expect(screen.getByText('Langkah 1 dari 9')).toBeInTheDocument();
  });

  it('completes the student path with validation, first income, and honest dashboard numbers', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/onboarding');

    await screen.findByRole('heading', {
      level: 1,
      name: 'Uangmu, dibagi dengan porsi yang jelas.',
    });

    // Step 1: welcome → mode.
    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Kamu sedang di posisi mana?' }),
    ).toBeInTheDocument();

    // Mode is required before continuing.
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pilih salah satu mode keuangan.');
    expect(screen.getByText('Langkah 2 dari 9')).toBeInTheDocument();

    await user.click(screen.getByText('Saya masih pelajar'));
    expect(screen.getByRole('radio', { name: /Saya masih pelajar/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 3: allocation is explanatory only; nothing is editable.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tiga amplop, satu aturan tetap' }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(screen.queryAllByRole('spinbutton')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 4: period.
    expect(screen.getByText('Langkah 4 dari 9')).toBeInTheDocument();
    await user.click(screen.getByText('Bulanan', { selector: 'span' }));
    expect(screen.getByRole('radio', { name: /^Bulanan/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 5: optional opening cash.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Ada saldo kas yang ingin dicatat?' }),
    ).toBeInTheDocument();
    const openingCashInput = screen.getByRole('textbox', { name: /Saldo kas awal/ });
    await user.type(openingCashInput, '250000');
    expect(openingCashInput).toHaveValue('250.000');
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 6: optional first income with inline validation and preview.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Catat pemasukan pertama' }),
    ).toBeInTheDocument();
    const amountInput = screen.getByRole('textbox', { name: /Nominal pemasukan/ });
    await user.type(amountInput, '1000001');
    expect(amountInput).toHaveValue('1.000.001');

    // Preview uses deterministic rounding: 500.001 / 300.000 / 200.000.
    expect(screen.getByText(rp(500_001))).toBeInTheDocument();
    expect(screen.getByText(rp(300_000))).toBeInTheDocument();
    expect(screen.getByText(rp(200_000))).toBeInTheDocument();
    expect(screen.getByText(rp(800_001))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(screen.getByText('Pilih sumber pemasukan.')).toBeInTheDocument();
    expect(screen.getByText('Tulis keterangan pemasukan ini.')).toBeInTheDocument();

    const sourceSelect = screen.getByRole('combobox', { name: /Sumber pemasukan/ });
    await screen.findByRole('option', { name: 'Uang saku bulanan' });
    await user.selectOptions(sourceSelect, 'Uang saku bulanan');
    await user.type(screen.getByRole('textbox', { name: /^Keterangan/ }), 'Uang saku Desember');
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 7: skip the optional savings goal.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Punya target tabungan kecil?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lewati langkah ini' }));

    // Step 8: enable reminders with the default time.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Mau diingatkan mencatat?' }),
    ).toBeInTheDocument();
    const reminderSwitch = screen.getByRole('switch', { name: 'Pengingat harian' });
    expect(reminderSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(reminderSwitch);
    expect(reminderSwitch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Jam pengingat')).toHaveValue('20:00');
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    // Step 9: review and finish.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Periksa sekali lagi' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pelajar')).toBeInTheDocument();
    expect(screen.getByText('Bulanan')).toBeInTheDocument();
    expect(screen.getByText(rp(250_000))).toBeInTheDocument();
    expect(screen.getByText(rp(1_000_001))).toBeInTheDocument();
    expect(screen.getByText(/Uang saku bulanan ·/)).toBeInTheDocument();
    expect(screen.getByText('Aktif, pukul 20:00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Selesai & buka Beranda' }));

    // Lands on the dashboard with data derived from the persisted records.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ringkasan uang sakumu' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getAllByText(rp(800_001)).length).toBeGreaterThan(0);
    expect(screen.getByText('Uang saku Desember')).toBeInTheDocument();
    expect(screen.getAllByText(rp(200_000)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Belum disisihkan').length).toBeGreaterThan(0);
    expect(screen.getByText(/Saldo kas awal yang tercatat/)).toBeInTheDocument();

    // Persisted state.
    const profile = await getProfile();
    expect(profile).toMatchObject({ mode: 'student', onboardingCompleted: true });
    expect(await getSettings()).toMatchObject({ periodType: 'monthly' });
    expect(await listOpeningCash()).toEqual([expect.objectContaining({ amount: 250_000 })]);
    expect(await getReminders()).toMatchObject({ enabled: true, localTime: '20:00' });
    expect(await getDb().goals.count()).toBe(0);

    const transactions = await getDb().transactions.toArray();
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      type: 'income',
      amount: 1_000_001,
    });
    expect(transactions[0]!.title).toBe('Uang saku Desember');
    expect(transactions[0]!.incomeSourceId).toBe('src:student:uang-saku-bulanan');

    const allocations = await getDb().allocations.toArray();
    expect(allocations).toHaveLength(1);
    expect(allocations[0]).toMatchObject({
      incomeTransactionId: transactions[0]!.id,
      needsAmount: 500_001,
      wantsAmount: 300_000,
      savingsAmount: 200_000,
      pendingSavingsAmount: 200_000,
      confirmedSavingsAmount: 0,
    });
  }, 30_000);

  it('rejects a custom period that ends before it starts', async () => {
    const user = userEvent.setup();
    renderAt('/onboarding');
    await screen.findByRole('heading', {
      level: 1,
      name: 'Uangmu, dibagi dengan porsi yang jelas.',
    });
    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    await user.click(screen.getByText('Saya sudah berpenghasilan'));
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    await user.click(screen.getByText('Kustom', { selector: 'span' }));
    const start = screen.getByLabelText(/Tanggal mulai/);
    const end = screen.getByLabelText(/Tanggal selesai/);
    fireEvent.change(start, { target: { value: '2026-12-20' } });
    fireEvent.change(end, { target: { value: '2026-12-10' } });
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    expect(
      screen.getByText('Tanggal selesai tidak boleh sebelum tanggal mulai.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Langkah 4 dari 9')).toBeInTheDocument();
  });
});

describe('returning users', () => {
  const todayKey = toLocalDateKey(new Date());

  it('persists data across a full remount and keeps completed users out of onboarding', async () => {
    await seedOnboarding({
      mode: 'income',
      firstIncome: {
        amount: 4_000_000,
        sourceId: 'src:income:gaji',
        description: 'Gaji bulanan',
        dateKey: todayKey,
      },
    });

    const first = renderAt('/');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ringkasan keuangan periode ini',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Gaji bulanan')).toBeInTheDocument();
    // 4.000.000 -> 2.000.000 needs + 1.200.000 wants = 3.200.000 spending budget.
    expect(screen.getAllByText(rp(3_200_000)).length).toBeGreaterThan(0);
    first.unmount();

    // Fresh provider, same IndexedDB data.
    const second = renderAt('/');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ringkasan keuangan periode ini',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Gaji bulanan')).toBeInTheDocument();
    second.unmount();

    const onboarding = renderAt('/onboarding');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ringkasan keuangan periode ini',
      }),
    ).toBeInTheDocument();
    expect(onboarding.router.state.location.pathname).toBe('/');
  });

  it('switches mode from Profil without deleting history, then reflects the new mode on Beranda', async () => {
    const user = userEvent.setup();
    await seedOnboarding({
      mode: 'income',
      firstIncome: {
        amount: 4_000_000,
        sourceId: 'src:income:gaji',
        description: 'Gaji bulanan',
        dateKey: todayKey,
      },
    });
    const transactionsBefore = await getDb().transactions.toArray();
    const allocationsBefore = await getDb().allocations.toArray();

    const { router } = renderAt('/profil');
    expect(await screen.findByRole('heading', { level: 1, name: 'Profil' })).toBeInTheDocument();
    expect(screen.getByText('Berpenghasilan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ganti mode keuangan' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ganti mode keuangan' });
    expect(within(dialog).getByRole('radio', { name: /^Pelajar/ })).toBeChecked();
    expect(
      within(dialog).getByText(/Riwayat transaksi, anggaran, dan tabungan tetap tersimpan/),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Ganti ke mode Pelajar' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Mode keuangan diganti ke Pelajar. Riwayat transaksimu tetap tersimpan.',
    );
    expect((await getProfile())?.mode).toBe('student');
    expect(await getDb().transactions.toArray()).toEqual(transactionsBefore);
    expect(await getDb().allocations.toArray()).toEqual(allocationsBefore);

    // New mode's wording appears on Beranda with the same data still counted.
    const sidebarNav = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0]!;
    await user.click(within(sidebarNav).getByRole('link', { name: 'Beranda' }));
    expect(router.state.location.pathname).toBe('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ringkasan uang sakumu' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Mode Pelajar/)).toBeInTheDocument();
    expect(screen.getByText('Gaji bulanan')).toBeInTheDocument();
  }, 20_000);
});
