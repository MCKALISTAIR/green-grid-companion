import { describe, expect, it } from 'vitest';
import * as mirror from './elexonGridData';
import { embeddedPayload, fuelinstPayload, SETTLEMENT_DATE } from '@/test/elexonFixtures';

// The Deno copy is built to Deno's looser settings, so this app's compiler
// must not load it: a computed path keeps it out of the type check.
const DENO_COPY = '../../supabase/functions/_shared/' + 'grid-demand.ts';

type Parsers = Pick<
  typeof mirror,
  | 'latestFuelinstSnapshot'
  | 'embeddedForPeriod'
  | 'appFuelFor'
  | 'fuelinstUrl'
  | 'embeddedForecastUrl'
  | 'MIX_FUELS'
  | 'MIX_MAX_AGE_MINUTES'
>;

describe('elexonGridData mirrors the grid-demand edge function parsing', () => {
  it('agrees on snapshots, embedded rows, fuel mapping and URLs', async () => {
    const deno = (await import(/* @vite-ignore */ DENO_COPY)) as Parsers;
    const now = new Date('2026-12-20T12:10:00Z');
    const older = fuelinstPayload('2026-12-20T11:55:00Z');
    const newer = fuelinstPayload('2026-12-20T12:00:00Z', { CCGT: 1, WIND: 2 });
    const payloads = [
      fuelinstPayload('2026-12-20T12:00:00Z'),
      { data: [...older.data, ...newer.data] },
      older.data,
      {},
      null,
    ];
    for (const p of payloads) {
      expect(mirror.latestFuelinstSnapshot(p)).toEqual(deno.latestFuelinstSnapshot(p));
    }
    for (const p of [
      embeddedPayload(4000, 800),
      embeddedPayload(null, 800),
      embeddedPayload(-1, 800),
      { success: false },
      {},
    ]) {
      expect(mirror.embeddedForPeriod(p, SETTLEMENT_DATE, 25)).toEqual(
        deno.embeddedForPeriod(p, SETTLEMENT_DATE, 25),
      );
    }
    for (const f of ['CCGT', 'OCGT', 'COAL', 'NUCLEAR', 'WIND', 'BIOMASS', 'NPSHYD', 'PS', 'OIL']) {
      expect(mirror.appFuelFor(f)).toBe(deno.appFuelFor(f));
    }
    expect(mirror.fuelinstUrl(now)).toBe(deno.fuelinstUrl(now));
    expect(mirror.embeddedForecastUrl()).toBe(deno.embeddedForecastUrl());
    expect(mirror.MIX_FUELS).toEqual(deno.MIX_FUELS);
    expect(mirror.MIX_MAX_AGE_MINUTES).toBe(deno.MIX_MAX_AGE_MINUTES);
  });
});
