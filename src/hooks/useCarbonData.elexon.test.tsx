import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCarbonData } from './useCarbonData';
import { GB_ESTIMATE_QUERY_KEY } from '@/lib/elexonFallback';
import { GB_ESTIMATE_LABEL } from '@/lib/regionalFallback';
import {
  embeddedPayload,
  fuelinstPayload,
  SNAPSHOT_EXPECTED_INTENSITY,
} from '@/test/elexonFixtures';

// NESO's Dec 2026 outage (/intensity 500, everything else 200 {}): the hook
// falls back to a GB-wide estimate from Elexon, for national and regional
// users alike, without touching the saved NESO figures.

const SLOT = 30 * 60_000;
const FIVE = 5 * 60_000;
const nowSlot = Math.floor(Date.now() / SLOT) * SLOT;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + 'Z';
const row = (ms: number, forecast: number) => ({
  from: iso(ms),
  to: iso(ms + SLOT),
  intensity: { forecast, actual: null, index: 'moderate' },
  generationmix: [{ fuel: 'wind', perc: 100 }],
});
const snapshotStart = new Date(Math.floor(Date.now() / FIVE) * FIVE - FIVE).toISOString();

let neso: 'good' | 'old' | 'outage' = 'good';
let elexon: 'up' | 'down' = 'up';

function stub() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.host === 'data.elexon.co.uk') {
        return elexon === 'up'
          ? Response.json(fuelinstPayload(snapshotStart))
          : new Response('Service Unavailable', { status: 503 });
      }
      if (u.host === 'api.neso.energy') {
        return elexon === 'up'
          ? Response.json(embeddedPayload(0, 1000))
          : new Response('{}', { status: 200 });
      }
      const path = u.pathname;
      if (neso === 'outage') {
        return path.startsWith('/intensity')
          ? new Response('Internal Server Error', { status: 500 })
          : new Response('{}', { status: 200 });
      }
      // 'old': NESO answers with a half hour that ended an hour ago (a saved, stale reading).
      const at = neso === 'old' ? nowSlot - 2 * SLOT : nowSlot;
      if (path.startsWith('/regional/intensity/') && path.includes('/regionid/')) {
        return Response.json({
          data: { regionid: 16, shortname: 'Scotland', data: [row(at, 42)] },
        });
      }
      if (path.startsWith('/regional'))
        return Response.json({ data: [{ from: iso(at), to: iso(at + SLOT), regions: [] }] });
      if (path.startsWith('/generation')) return Response.json({ data: [row(at, 0)] });
      return Response.json({ data: [row(at, 150), row(at + SLOT, 140)] });
    }),
  );
}

const wrapper = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

afterEach(() => {
  vi.unstubAllGlobals();
  neso = 'good';
  elexon = 'up';
});

describe('useCarbonData: Elexon GB estimate while NESO is down', () => {
  it(
    'national user, fresh install: NESO 500 and {} show the labelled GB estimate',
    { timeout: 15_000 },
    async () => {
      neso = 'outage';
      stub();
      const qc = client();
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      await waitFor(() => expect(result.current.gbEstimate).not.toBeNull(), { timeout: 10_000 });
      expect(result.current.hasReading).toBe(true);
      expect(result.current.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
      expect(result.current.region).toBe(GB_ESTIMATE_LABEL);
      expect(result.current.isActualReading).toBe(false);
      expect(result.current.usingNationalFallback).toBe(false);
      expect(result.current.gbEstimate).toEqual({ asOf: snapshotStart, regional: false });
      expect(result.current.lastUpdated).toBe(snapshotStart);
      expect(result.current.generationMix.find((m) => m.fuel === 'gas')?.perc).toBe(40);
      // NESO's own queries stay failed and empty: nothing was written over them.
      expect(qc.getQueryData(['national'])).toBeUndefined();
      // No 48h forecast from Elexon: the forecast stays NESO's (empty here).
      expect(result.current.forecast).toEqual([]);
    },
  );

  it(
    'regional user: same GB-wide figure, flagged regional, never the region name',
    { timeout: 15_000 },
    async () => {
      neso = 'outage';
      stub();
      const { result } = renderHook(() => useCarbonData('Scotland'), {
        wrapper: wrapper(client()),
      });
      await waitFor(() => expect(result.current.gbEstimate).not.toBeNull(), { timeout: 10_000 });
      expect(result.current.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
      expect(result.current.gbEstimate?.regional).toBe(true);
      expect(result.current.region).toBe(GB_ESTIMATE_LABEL);
      expect(result.current.region).not.toBe('Scotland');
    },
  );

  it(
    'a saved NESO reading for an earlier half hour gives way to the estimate but stays saved',
    { timeout: 15_000 },
    async () => {
      neso = 'old';
      stub();
      const qc = client();
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      await waitFor(() => expect(result.current.intensity).toBe(150));
      expect(result.current.gbEstimate).toBeNull();

      neso = 'outage';
      await act(async () => {
        await result.current.refetch();
      });
      await waitFor(() => expect(result.current.gbEstimate).not.toBeNull(), { timeout: 10_000 });
      expect(result.current.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
      // The good NESO figure is untouched in the cache and comes back if Elexon fails.
      expect(qc.getQueryData(['national'])).toMatchObject({ intensity: { forecast: 150 } });
      expect(qc.getQueryData(GB_ESTIMATE_QUERY_KEY)).toMatchObject({ source: 'elexon' });
    },
  );

  it(
    'a saved NESO reading for this half hour is kept; no estimate is fetched',
    { timeout: 15_000 },
    async () => {
      stub();
      const qc = client();
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      await waitFor(() => expect(result.current.intensity).toBe(150));
      neso = 'outage';
      await act(async () => {
        await result.current.refetch();
      });
      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 10_000 });
      expect(result.current.intensity).toBe(150);
      expect(result.current.gbEstimate).toBeNull();
      const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes('data.elexon.co.uk'))).toBe(false);
    },
  );

  it(
    'NESO and Elexon both down: falls through to the saved figure',
    { timeout: 15_000 },
    async () => {
      neso = 'old';
      stub();
      const qc = client();
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      await waitFor(() => expect(result.current.intensity).toBe(150));
      neso = 'outage';
      elexon = 'down';
      await act(async () => {
        await result.current.refetch();
      });
      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 10_000 });
      await waitFor(() => expect(qc.getQueryState(GB_ESTIMATE_QUERY_KEY)?.status).toBe('error'));
      expect(result.current.gbEstimate).toBeNull();
      expect(result.current.hasReading).toBe(true);
      expect(result.current.intensity).toBe(150);
      expect(result.current.region).not.toBe(GB_ESTIMATE_LABEL);
    },
  );

  it(
    'NESO and Elexon both down on a fresh install: no reading, the unavailable state',
    { timeout: 15_000 },
    async () => {
      neso = 'outage';
      elexon = 'down';
      stub();
      const qc = client();
      const { result } = renderHook(() => useCarbonData('GB'), { wrapper: wrapper(qc) });
      await waitFor(() => expect(qc.getQueryState(GB_ESTIMATE_QUERY_KEY)?.status).toBe('error'), {
        timeout: 10_000,
      });
      await waitFor(() => expect(result.current.isLoading).toBe(false), { timeout: 10_000 });
      expect(result.current.isError).toBe(true);
      expect(result.current.hasReading).toBe(false);
      expect(result.current.gbEstimate).toBeNull();
    },
  );
});
