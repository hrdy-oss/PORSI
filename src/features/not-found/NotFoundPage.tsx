import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Halaman tidak ditemukan');

  return (
    <Card padding="lg" className="mx-auto max-w-lg text-center">
      <p className="tabular-nums font-display text-5xl font-bold text-primary">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-secondary-strong">
        Alamat yang kamu buka tidak tersedia di Porsi. Kembali ke Beranda untuk melanjutkan.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-[var(--radius-button)] bg-primary px-4 text-[0.9375rem] font-medium text-white transition-colors duration-150 hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Ke Beranda
      </Link>
    </Card>
  );
}
