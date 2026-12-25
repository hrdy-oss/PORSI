import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router/router';
import { getDb } from '@/db/database';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';
import { getByIncomeTransactionId } from '@/repositories/allocationRepository';
import { toLocalDateKey } from '@/lib/dates';

beforeEach(async () => {
  await freshDatabase();
  await seedOnboarding({
    mode: 'student',
    firstIncome: {
      amount: 500_000,
      sourceId: 'src:student:uang-saku-mingguan',
      description: 'Uang saku mingguan',
      dateKey: toLocalDateKey(new Date()),
    },
  });
});

afterEach(async () => {
  await getDb().delete();
});

describe('SavingsPage', () => {
  it('records a partial emergency deposit from quick-add and refreshes the balance', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(routes, {
      initialEntries: ['/tabungan?aksi=setor-tabungan'],
    });
    render(<RouterProvider router={router} />);

    await screen.findByRole('heading', { level: 1, name: 'Tabungan & dana darurat' });
    await screen.findByRole('heading', { level: 2, name: 'Setor tabungan' });
    await user.type(screen.getByLabelText(/Nominal/), '40000');
    await user.selectOptions(screen.getByLabelText('Tujuan setoran'), 'emergency');
    await user.click(screen.getByRole('button', { name: 'Simpan setoran' }));

    expect(await screen.findByText('Setoran tabungan tercatat.')).toHaveTextContent(
      'Setoran tabungan tercatat.',
    );
    expect(await getDb().deposits.toArray()).toEqual([
      expect.objectContaining({ amount: 40_000, destinationType: 'emergency' }),
    ]);
    const income = await getDb().transactions.where('type').equals('income').first();
    const allocation = await getByIncomeTransactionId(income!.id);
    expect(allocation).toMatchObject({
      pendingSavingsAmount: 60_000,
      confirmedSavingsAmount: 40_000,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/tabungan'));
  });
});
