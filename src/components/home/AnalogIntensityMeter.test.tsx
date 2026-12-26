import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AnalogIntensityMeter } from './AnalogIntensityMeter';

describe('AnalogIntensityMeter', () => {
  it('renders meter with semantic ARIA attributes', () => {
    render(<AnalogIntensityMeter intensity={15} />);
    const meter = screen.getByRole('meter');
    expect(meter).toBeInTheDocument();
    expect(meter).toHaveAttribute('aria-valuenow', '15');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '400');
    expect(meter).toHaveAttribute('aria-valuetext', expect.stringContaining('15 grams'));
  });

  it('renders for high carbon intensity', () => {
    render(<AnalogIntensityMeter intensity={250} isInk={true} />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '250');
    expect(meter).toHaveAttribute('aria-valuetext', expect.stringContaining('very high'));
  });
});
