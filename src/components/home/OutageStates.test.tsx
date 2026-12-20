import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OutageCard } from './OutageCard';
import { StaleReadingNotice } from './StaleReadingNotice';
import { OUTAGE_COPY, RETRYING_LABEL, STALE_COPY } from '@/lib/voice/errorStatesCopy';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe('fresh install during a NESO outage (no saved reading)', () => {
  it('says GB grid data is temporarily unavailable, never UK', () => {
    render(<OutageCard onRetry={() => {}} />);
    expect(screen.getByTestId('outage-card')).toHaveTextContent(
      'GB grid data temporarily unavailable',
    );
    expect(screen.getByTestId('outage-card').textContent).not.toMatch(/\bUK\b/);
    expect(screen.getByText(/NESO/)).toBeInTheDocument();
  });

  it('Retry shows progress until the refetch settles, then is ready again', async () => {
    const d = deferred();
    const onRetry = vi.fn(() => d.promise);
    render(<OutageCard onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: OUTAGE_COPY.action }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    const busy = screen.getByRole('button', { name: RETRYING_LABEL });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(busy);
    expect(onRetry).toHaveBeenCalledTimes(1);
    d.resolve();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: OUTAGE_COPY.action })).toBeEnabled(),
    );
  });

  it('a failed retry also clears the progress state', async () => {
    render(<OutageCard onRetry={() => Promise.reject(new Error('still down'))} />);
    fireEvent.click(screen.getByRole('button', { name: OUTAGE_COPY.action }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: OUTAGE_COPY.action })).toBeEnabled(),
    );
  });
});

describe('saved reading on screen during a NESO outage', () => {
  const from = '2026-12-20T14:00:00Z';
  const now = Date.parse('2026-12-20T18:10:00Z');

  it('marks the figures as saved and says from when', () => {
    render(<StaleReadingNotice outage readingFrom={from} nowMs={now} onRetry={() => {}} />);
    const card = screen.getByTestId('stale-reading-notice');
    expect(card).toHaveTextContent(STALE_COPY.outageTitle);
    expect(card).toHaveTextContent('GB grid figure from 14:00');
    expect(card.textContent).not.toMatch(/\bUK\b/);
  });

  it('names the day when the saved reading is from an earlier day', () => {
    render(
      <StaleReadingNotice
        outage
        readingFrom="2026-12-18T09:30:00Z"
        nowMs={now}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByTestId('stale-reading-notice')).toHaveTextContent('from 09:30 Friday');
  });

  it('shows during an outage even when the reading is recent', () => {
    render(
      <StaleReadingNotice
        outage
        readingFrom="2026-12-20T18:00:00Z"
        nowMs={now}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByTestId('stale-reading-notice')).toBeInTheDocument();
  });

  it('Retry shows progress while it runs', async () => {
    const d = deferred();
    render(<StaleReadingNotice outage readingFrom={from} nowMs={now} onRetry={() => d.promise} />);
    fireEvent.click(screen.getByRole('button', { name: STALE_COPY.action }));
    expect(screen.getByRole('button', { name: RETRYING_LABEL })).toBeDisabled();
    d.resolve();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: STALE_COPY.action })).toBeEnabled(),
    );
  });

  it('keeps the plain stale copy for non-outage failures', () => {
    render(<StaleReadingNotice force readingFrom={from} nowMs={now} onRetry={() => {}} />);
    expect(screen.getByTestId('stale-reading-notice')).toHaveTextContent(STALE_COPY.title);
  });
});
