import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress, clampPercent } from '@/components/ui/Progress';

describe('Progress', () => {
  it('clamps values above 100 and below 0 for the bar and aria-valuenow', () => {
    render(
      <>
        <Progress label="Keinginan" value={140} valueText="140% dari anggaran" />
        <Progress label="Kebutuhan" value={-20} />
      </>,
    );

    const over = screen.getByRole('progressbar', { name: 'Keinginan' });
    expect(over).toHaveAttribute('aria-valuenow', '100');
    expect(over).toHaveAttribute('aria-valuetext', '140% dari anggaran');
    expect(over.firstElementChild).toHaveStyle({ width: '100%' });

    const under = screen.getByRole('progressbar', { name: 'Kebutuhan' });
    expect(under).toHaveAttribute('aria-valuenow', '0');
  });

  it('handles a null value (zero budget) without dividing by zero', () => {
    expect(clampPercent(null)).toBe(0);
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(clampPercent(42.6)).toBe(42.6);

    render(<Progress label="Tabungan" value={null} />);
    expect(screen.getByRole('progressbar', { name: 'Tabungan' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
  });
});
