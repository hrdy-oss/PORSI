import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from '@/components/ui/Input';

describe('Input', () => {
  it('associates the label, hint and error with the field', () => {
    render(
      <Input
        label="Nominal"
        leading="Rp"
        hint="Isi angka tanpa titik"
        error="Masukkan nominal pengeluaran."
      />,
    );

    const input = screen.getByLabelText(/Nominal/);
    expect(input).toHaveAccessibleDescription(
      'Masukkan nominal pengeluaran. Isi angka tanpa titik',
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Masukkan nominal pengeluaran.');
  });

  it('omits error semantics when valid', () => {
    render(<Input label="Keterangan" required />);
    const input = screen.getByLabelText(/Keterangan/);
    expect(input).toBeRequired();
    expect(input).not.toHaveAttribute('aria-invalid');
  });
});
