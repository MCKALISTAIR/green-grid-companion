import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { GbEstimateNotice } from './GbEstimateNotice';
import { GB_ESTIMATE_COPY } from '@/lib/voice/errorStatesCopy';

// 19:35 GMT on 20 Dec 2026.
const AS_OF = '2026-12-20T19:35:00.000Z';

describe('GbEstimateNotice', () => {
  it('national user: badge, GB-wide line with the time, BMRS and NESO credit, retry', () => {
    const onRetry = vi.fn();
    render(<GbEstimateNotice asOf={AS_OF} regional={false} onRetry={onRetry} />);
    const card = screen.getByTestId('gb-estimate-notice');
    expect(screen.getByTestId('gb-estimate-badge')).toHaveTextContent('GB estimate');
    expect(card).toHaveTextContent("NESO's live feed is down");
    expect(card).toHaveTextContent('This is a GB-wide estimate from Elexon grid data as of 19:35.');
    expect(card.textContent).not.toMatch(/your region/);
    expect(screen.getByTestId('gb-estimate-attribution')).toHaveTextContent(
      'Contains BMRS data © Elexon Limited copyright and database right 2026. Supported by National Energy SO Open Data.',
    );
    fireEvent.click(screen.getByRole('button', { name: GB_ESTIMATE_COPY.action }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("regional user: says it is not their region's figure", () => {
    render(<GbEstimateNotice asOf={AS_OF} regional onRetry={() => {}} />);
    expect(screen.getByTestId('gb-estimate-notice')).toHaveTextContent(
      "This is a GB-wide estimate from Elexon grid data as of 19:35, not your region's figure.",
    );
  });

  it('says GB, never UK, and uses no em dashes', () => {
    render(<GbEstimateNotice asOf={AS_OF} regional onRetry={() => {}} />);
    const text = screen.getByTestId('gb-estimate-notice').textContent ?? '';
    expect(text).not.toMatch(/\bUK\b/);
    expect(text).not.toContain('\u2014');
    for (const line of [GB_ESTIMATE_COPY.info(true), GB_ESTIMATE_COPY.info(false)]) {
      expect(line).not.toContain('\u2014');
    }
  });
});
