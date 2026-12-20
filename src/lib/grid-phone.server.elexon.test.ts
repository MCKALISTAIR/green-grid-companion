import { afterEach, describe, expect, it, vi } from 'vitest';
import { GridNow } from '@/lib/api-schemas/grid';
import { ApiRouteError } from '@/lib/api-route';
import { gridNow, NATIONAL_REGION_ID } from '@/lib/grid-phone.server';
import {
  embeddedPayload,
  fuelinstPayload,
  SNAPSHOT_EXPECTED_INTENSITY,
} from '@/test/elexonFixtures';

// Phone builds that opt in get a labelled GB-wide Elexon estimate while NESO is
// down. Older builds (no opt-in) keep the 502 they already handle.

const FIVE = 5 * 60_000;
const SLOT = 30 * 60_000;
const snapshotStart = new Date(Math.floor(Date.now() / FIVE) * FIVE - FIVE).toISOString();
const nowSlot = Math.floor(Date.now() / SLOT) * SLOT;

function stub({ neso, elexon }: { neso: 'up' | 'outage'; elexon: 'up' | 'down' }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.host === 'data.elexon.co.uk') {
        return elexon === 'up'
          ? Response.json(fuelinstPayload(snapshotStart))
          : new Response('down', { status: 500 });
      }
      if (u.host === 'api.neso.energy') return Response.json(embeddedPayload(0, 1000));
      if (neso === 'outage') {
        return u.pathname.startsWith('/intensity')
          ? new Response('Internal Server Error', { status: 500 })
          : new Response('{}', { status: 200 });
      }
      const slot = {
        from: new Date(nowSlot).toISOString(),
        to: new Date(nowSlot + SLOT).toISOString(),
        intensity: { forecast: 120, actual: null, index: 'moderate' },
        generationmix: [{ fuel: 'wind', perc: 100 }],
      };
      if (u.pathname.includes('/regionid/')) {
        return Response.json({ data: { regionid: 2, shortname: 'South Scotland', data: [slot] } });
      }
      return Response.json({ data: [slot] });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('phone grid-now: Elexon GB estimate while NESO is down', () => {
  it.each([
    ['GB', NATIONAL_REGION_ID],
    ['a region', 2],
  ])('%s: NESO 500 and {} answer with the labelled GB estimate', async (_name, regionId) => {
    stub({ neso: 'outage', elexon: 'up' });
    const reading = await gridNow(regionId, { allowEstimate: true });
    expect(GridNow.parse(reading)).toEqual(reading);
    // Always Great Britain: never presented as the requested region's figure.
    expect(reading.regionId).toBe(NATIONAL_REGION_ID);
    expect(reading.regionName).toBe('Great Britain');
    expect(reading.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
    expect(reading.band).toBe('high');
    expect(reading.estimate).toEqual({ source: 'elexon', asOf: snapshotStart });
    expect(reading.mix.find((m) => m.fuel === 'gas')?.percent).toBe(40);
  });

  it('older builds that do not opt in still get the 502 they handle', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stub({ neso: 'outage', elexon: 'up' });
    await expect(gridNow(2)).rejects.toMatchObject({ status: 502 });
    const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes('elexon'))).toBe(false);
  });

  it('NESO and Elexon both down: the NESO 502 stands', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stub({ neso: 'outage', elexon: 'down' });
    const error = await gridNow(2, { allowEstimate: true }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRouteError);
    expect((error as ApiRouteError).status).toBe(502);
  });

  it('NESO up: the regional NESO reading, with no estimate flag', async () => {
    stub({ neso: 'up', elexon: 'up' });
    const reading = await gridNow(2, { allowEstimate: true });
    expect(reading.regionName).toBe('South Scotland');
    expect(reading.intensity).toBe(120);
    expect('estimate' in reading).toBe(false);
  });
});
