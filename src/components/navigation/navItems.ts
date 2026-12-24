import { House, ReceiptText, UserRound, Wallet, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Short description used by assistive tech when the label is hidden. */
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/transaksi', label: 'Transaksi', icon: ReceiptText },
  { to: '/anggaran', label: 'Anggaran', icon: Wallet },
  { to: '/profil', label: 'Profil', icon: UserRound },
];

export const MOBILE_LEFT_ITEMS = NAV_ITEMS.slice(0, 2);
export const MOBILE_RIGHT_ITEMS = NAV_ITEMS.slice(2);

export type QuickAddIntent = 'pemasukan' | 'pengeluaran' | 'setor-tabungan';

export interface QuickAddAction {
  intent: QuickAddIntent;
  label: string;
  description: string;
  to: string;
}

export const QUICK_ADD_ACTIONS: QuickAddAction[] = [
  {
    intent: 'pemasukan',
    label: 'Tambah pemasukan',
    description: 'Uang masuk dibagi otomatis 50% kebutuhan, 30% keinginan, 20% tabungan.',
    to: '/transaksi?aksi=pemasukan',
  },
  {
    intent: 'pengeluaran',
    label: 'Catat pengeluaran',
    description: 'Tulis untuk apa uangnya keluar, lalu pilih kebutuhan atau keinginan.',
    to: '/transaksi?aksi=pengeluaran',
  },
  {
    intent: 'setor-tabungan',
    label: 'Setor tabungan',
    description: 'Sisihkan sebagian atau seluruh rencana tabungan yang masih tertunda.',
    to: '/anggaran?aksi=setor-tabungan',
  },
];
