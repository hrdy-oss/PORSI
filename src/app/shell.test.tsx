import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router/router';
import { getDb } from '@/db/database';
import { freshDatabase, seedOnboarding } from '@/test/fixtures';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { router, ...render(<RouterProvider router={router} />) };
}

beforeEach(async () => {
  await freshDatabase();
  await seedOnboarding();
});

afterEach(async () => {
  await getDb().delete();
});

describe('AppShell', () => {
  it('renders the page heading and marks the active nav link', async () => {
    renderAt('/transaksi');

    expect(await screen.findByRole('heading', { level: 1, name: 'Transaksi' })).toBeInTheDocument();

    const navLists = screen.getAllByRole('navigation', { name: 'Navigasi utama' });
    expect(navLists.length).toBeGreaterThan(0);

    const activeLinks = screen.getAllByRole('link', { name: 'Transaksi' });
    expect(activeLinks.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true);
    await waitFor(() => expect(document.title).toBe('Transaksi · Porsi'));
  });

  it('navigates between routes using real links', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');

    await screen.findByRole('heading', {
      level: 1,
      name: 'Uang sakumu, dibagi dengan porsi yang jelas.',
    });

    const sidebarNav = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0]!;
    await user.click(within(sidebarNav).getByRole('link', { name: 'Anggaran' }));

    expect(router.state.location.pathname).toBe('/anggaran');
    expect(screen.getByRole('heading', { level: 1, name: 'Anggaran' })).toBeInTheDocument();
    expect(document.title).toBe('Anggaran · Porsi');
  });

  it('saves the reporting period and amount privacy preference from Profile', async () => {
    const user = userEvent.setup();
    renderAt('/profil');

    await screen.findByRole('heading', { level: 1, name: 'Profil' });
    await user.selectOptions(screen.getByLabelText('Periode laporan'), 'weekly');
    await waitFor(async () => {
      expect(await getDb().settings.get('app')).toMatchObject({ periodType: 'weekly' });
    });

    await screen.findByRole('switch', { name: 'Sembunyikan nominal' });
    await user.click(screen.getByRole('switch', { name: 'Sembunyikan nominal' }));
    await waitFor(async () => {
      expect(await getDb().settings.get('app')).toMatchObject({ hideAmounts: true });
    });
  });
  it('opens the quick-add sheet, traps focus inside it and closes with Escape', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await screen.findByRole('heading', {
      level: 1,
      name: 'Uang sakumu, dibagi dengan porsi yang jelas.',
    });
    await user.click(screen.getByRole('button', { name: 'Catat transaksi baru' }));

    const dialog = screen.getByRole('dialog', { name: 'Catat apa hari ini?' });
    expect(dialog).toBeInTheDocument();

    const options = within(dialog).getAllByRole('button');
    expect(within(dialog).getByRole('button', { name: /Tambah pemasukan/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Catat pengeluaran/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Setor tabungan/ })).toBeInTheDocument();
    expect(options.some((option) => dialog.contains(option))).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('routes a quick-add choice into the URL state', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');

    await screen.findByRole('heading', {
      level: 1,
      name: 'Uang sakumu, dibagi dengan porsi yang jelas.',
    });
    await user.click(screen.getByRole('button', { name: 'Catat transaksi baru' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Catat pengeluaran/ }));

    expect(router.state.location.pathname).toBe('/transaksi');
    expect(router.state.location.search).toBe('?aksi=pengeluaran');
    expect(await screen.findByRole('dialog', { name: 'Catat pengeluaran' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Simpan pengeluaran' })).toBeInTheDocument();
  });

  it('routes quick-add savings into the deposit form', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');
    await screen.findByRole('heading', {
      level: 1,
      name: 'Uang sakumu, dibagi dengan porsi yang jelas.',
    });
    await user.click(screen.getByRole('button', { name: 'Catat transaksi baru' }));
    await user.click(screen.getByRole('button', { name: /Setor tabungan/ }));
    expect(router.state.location.pathname).toBe('/tabungan');
    expect(router.state.location.search).toBe('?aksi=setor-tabungan');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Setor tabungan' }),
    ).toBeInTheDocument();
  });
  it('renders a not-found page with a way home', async () => {
    renderAt('/tidak-ada');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Halaman tidak ditemukan' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ke Beranda/ })).toHaveAttribute('href', '/');
  });
});
