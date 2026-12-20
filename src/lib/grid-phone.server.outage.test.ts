import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRouteError } from '@/lib/api-route';
import { gridForecast, gridNow, gridRegions, regionIdForPostcode } from '@/lib/grid-phone.server';

// The phone app reads NESO through these. In the Dec 2026 outage NESO sent 500s
// and empty `{}` 200s: each must answer 502 (the app then keeps what it saved),
// never a 200 with an empty list that would replace the phone's saved figures.

const SLOT = 30 * 60_000;
const nowSlot = Math.floor(Date.now() / SLOT) * SLOT;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + 'Z';
const row = (ms: number, forecast = 120) => ({
  from: iso(ms),
  to: iso(ms + SLOT),
  intensity: { forecast, actual: null, index: 'moderate' },
});

function route(handler: (path: string) => { status?: number; body: unknown }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const { status = 200, body } = handler(new URL(url).pathname);
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
    }),
  );
}

const outage = (path: string) =>
  path.startsWith('/intensity') ? { status: 500, body: 'Internal Server Error' } : { body: {} };

async function statusOf(p: Promise<unknown>): Promise<number | 'ok'> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    expect(e).toBeInstanceOf(ApiRouteError);
    return (e as ApiRouteError).status;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('phone grid endpoints during a NESO outage', () => {
  it.each([
    ['now, GB', () => gridNow(0)],
    ['now, a region', () => gridNow(16)],
    ['forecast, GB', () => gridForecast(0)],
    ['forecast, a region', () => gridForecast(16)],
    ['regions', () => gridRegions()],
    ['postcode lookup', () => regionIdForPostcode('EH12 5AB')],
  ])('%s answers 502 for 500s and {}', async (_name, call) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    route(outage);
    expect(await statusOf(call())).toBe(502);
  });

  it('forecast answers 502 when NESO sends an empty list', async () => {
    route(() => ({ body: { data: { regionid: 16, data: [] } } }));
    expect(await statusOf(gridForecast(16))).toBe(502);
  });

  it('regions answers 502 when no region has a figure', async () => {
    route(() => ({
      body: { data: [{ from: 'a', to: 'b', regions: [{ regionid: 3, shortname: 'X' }] }] },
    }));
    expect(await statusOf(gridRegions())).toBe(502);
  });

  it('GB now still answers when only /generation is empty', async () => {
    route((path) =>
      path.startsWith('/generation') ? { body: {} } : { body: { data: [row(nowSlot, 140)] } },
    );
    const now = await gridNow(0);
    expect(now.intensity).toBe(140);
    expect(now.regionName).toBe('Great Britain');
    expect(now.mix).toEqual([]);
  });
});
