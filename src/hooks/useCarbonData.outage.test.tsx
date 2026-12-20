import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCarbonData } from './useCarbonData';
import { isNesoRequestFailure } from '@/lib/carbonApi';

// Real carbonApi, fetch mocked: a good load, then NESO's Dec 2026 outage
// (/intensity 500, everything else 200 `{}`). The saved reading must stay.

const SLOT = 30 * 60_000;
const nowSlot = Math.floor(Date.now() / SLOT) * SLOT;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + 'Z';
const row = (ms: number, forecast: number) => ({
  from: iso(ms),
  to: iso(ms + SLOT),
  intensity: { forecast, actual: null, index: 'moderate' },
  generationmix: [{ fuel: 'wind', perc: 100 }],
});

let mode: 'good' | 'outage' = 'good';

function stubNeso() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (mode === 'outage') {
        return path.startsWith('/intensity')
          ? new Response('Internal Server Error', { status: 500 })
          : new Response('{}', { status: 200 });
      }
      if (path.startsWith('/regional/intensity/') && path.includes('/regionid/')) {
        return Response.json({
          data: { regionid: 16, shortname: 'Scotland', data: [row(nowSlot, 42)] },
        });
      }
      if (path.startsWith('/regional'))
        return Response.json({
          data: [{ from: iso(nowSlot), to: iso(nowSlot + SLOT), regions: [] }],
        });
      if (path.startsWith('/generation')) return Response.json({ data: [row(nowSlot, 0)] });
      return Response.json({ data: [row(nowSlot, 150), row(nowSlot + SLOT, 140)] });
    }),
  );
}

const wrapper = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };

afterEach(() => {
  vi.unstubAllGlobals();
  mode = 'good';
});

describe('useCarbonData during a NESO outage', () => {
  it('GB: a 500 and {} never replace the saved reading; it is flagged as a NESO failure', async () => {
    stubNeso();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
    await waitFor(() => expect(result.current.hasReading).toBe(true));
    expect(result.current.intensity).toBe(150);
    const savedFrom = result.current.lastUpdated;

    mode = 'outage';
    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.hasReading).toBe(true);
    expect(result.current.intensity).toBe(150);
    expect(result.current.lastUpdated).toBe(savedFrom);
    expect(result.current.forecast.length).toBeGreaterThan(0);
    expect(result.current.generationMix).toEqual([{ fuel: 'wind', perc: 100 }]);
    expect(isNesoRequestFailure(result.current.error)).toBe(true);
    // The cache itself still holds the good data, so a restart shows it too.
    expect(qc.getQueryData(['national'])).toMatchObject({ intensity: { forecast: 150 } });
    expect(qc.getQueryData(['generation'])).toEqual([{ fuel: 'wind', perc: 100 }]);
  });

  it('a region: {} for the region keeps its saved figure', { timeout: 15_000 }, async () => {
    stubNeso();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useCarbonData('Scotland'), { wrapper: wrapper(qc) });
    await waitFor(() => expect(result.current.intensity).toBe(42));

    mode = 'outage';
    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 10_000 });
    expect(result.current.intensity).toBe(42);
    expect(result.current.region).toBe('Scotland');
  });

  it(
    'fresh install during the outage: an error with no reading, not a fake 0',
    { timeout: 15_000 },
    async () => {
      mode = 'outage';
      stubNeso();
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      // The regions list keeps its own two retries before the hook settles.
      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 10_000 });
      expect(result.current.hasReading).toBe(false);
      expect(result.current.isLoading).toBe(false);
      expect(isNesoRequestFailure(result.current.error)).toBe(true);
    },
  );
});
