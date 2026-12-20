import { afterEach, describe, expect, it, vi } from 'vitest';
import { dehydrate, QueryClient } from '@tanstack/react-query';
import {
  computeGbEstimate,
  ELEXON_FUEL_FACTORS,
  fetchGbEstimate,
  GB_ESTIMATE_QUERY_KEY,
  GbEstimateUnavailableError,
  INTERCONNECTOR_FACTORS,
  isFreshGbEstimate,
  isSolarDaytime,
  shouldPersistQuery,
  type GbEstimate,
} from './elexonFallback';
import {
  embeddedPayload,
  fuelinstPayload,
  SNAPSHOT_EXPECTED_INTENSITY,
  SNAPSHOT_FUELS,
} from '@/test/elexonFixtures';

// 02:00 and 12:00 London (GMT in December).
const NIGHT = new Date('2026-12-20T02:10:00Z');
const NOON = new Date('2026-12-20T12:10:00Z');
const start = (now: Date) => new Date(now.getTime() - 10 * 60_000).toISOString();

function refusal(run: () => unknown): string | undefined {
  try {
    run();
  } catch (e) {
    expect(e).toBeInstanceOf(GbEstimateUnavailableError);
    return (e as GbEstimateUnavailableError).reason;
  }
  return undefined;
}

/** Intensity for one domestic fuel plus one import, nothing else. */
function single(fuels: Record<string, number>, now = NIGHT): number {
  const base = { CCGT: 0, NUCLEAR: 0, WIND: 0, BIOMASS: 0, ...fuels };
  return computeGbEstimate({
    fuelinst: fuelinstPayload(start(now), base),
    embedded: embeddedPayload(0, 0),
    now,
  }).intensity;
}

describe('computeGbEstimate: GB intensity from FUELINST and embedded solar/wind', () => {
  it('divides emissions by GB generation + imports + embedded - exports', () => {
    const e = computeGbEstimate({
      fuelinst: fuelinstPayload(start(NIGHT)),
      embedded: embeddedPayload(0, 1000),
      now: NIGHT,
    });
    expect(e.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
    expect(e.index).toBe('high');
    expect(e.source).toBe('elexon');
    expect(e.asOf).toBe(start(NIGHT));
    expect(e.from).toBe('2026-12-20T02:00:00.000Z');
    expect(e.to).toBe('2026-12-20T02:30:00.000Z');
    expect(e.embeddedIncluded).toBe(true);
  });

  it('builds the mix from supply, with embedded wind and no exports or pumping', () => {
    const e = computeGbEstimate({
      fuelinst: fuelinstPayload(start(NIGHT)),
      embedded: embeddedPayload(0, 1000),
      now: NIGHT,
    });
    const perc = Object.fromEntries(e.generationmix.map((m) => [m.fuel, m.perc]));
    // Supply 25,000 MW: gas 10,000, wind 6,000 + 1,000, nuclear 4,000, imports 2,000, biomass 2,000.
    expect(perc).toEqual({
      biomass: 8,
      coal: 0,
      imports: 8,
      gas: 40,
      nuclear: 16,
      other: 0,
      hydro: 0,
      solar: 0,
      wind: 28,
    });
    expect(e.generationmix.reduce((s, m) => s + m.perc, 0)).toBeCloseTo(100, 5);
  });

  it('adds embedded solar to the mix and the demand it spreads emissions over', () => {
    const e = computeGbEstimate({
      fuelinst: fuelinstPayload(start(NOON)),
      embedded: embeddedPayload(5000, 1000),
      now: NOON,
    });
    // Same grams over 29,000 MW instead of 24,000.
    expect(e.intensity).toBe(Math.round(4_707_000 / 29_000));
    expect(e.generationmix.find((m) => m.fuel === 'solar')?.perc).toBe(16.7);
  });

  it('an exporting interconnector only reduces demand: no import grams, not in the mix', () => {
    const exporting = single({ CCGT: 1000, INTNED: -500 });
    // 1000 x 394 over (1000 - 500).
    expect(exporting).toBe(788);
    const e = computeGbEstimate({
      fuelinst: fuelinstPayload(start(NIGHT), {
        CCGT: 1000,
        NUCLEAR: 0,
        WIND: 0,
        BIOMASS: 0,
        INTNED: -500,
      }),
      embedded: embeddedPayload(0, 0),
      now: NIGHT,
    });
    expect(e.generationmix.find((m) => m.fuel === 'imports')?.perc).toBe(0);
  });

  it.each(Object.entries(INTERCONNECTOR_FACTORS))(
    'imports over %s use that country factor (%i g)',
    (ic, factor) => {
      // 1000 MW nuclear (0 g) + 1000 MW imported: half the import factor.
      expect(single({ NUCLEAR: 1000, [ic]: 1000 })).toBe(Math.round(factor / 2));
    },
  );

  it('uses NESO factors per fuel type, including OCGT, coal and oil', () => {
    for (const [fuel, factor] of Object.entries(ELEXON_FUEL_FACTORS)) {
      expect(single({ NUCLEAR: 1000, [fuel]: 1000 + (fuel === 'NUCLEAR' ? 1000 : 0) })).toBe(
        fuel === 'NUCLEAR' ? 0 : Math.round(factor / 2),
      );
    }
    expect(ELEXON_FUEL_FACTORS).toMatchObject({
      CCGT: 394,
      OCGT: 651,
      COAL: 937,
      OIL: 935,
      BIOMASS: 120,
      OTHER: 300,
      NUCLEAR: 0,
      NPSHYD: 0,
      WIND: 0,
      SOLAR: 0,
      PS: 0,
    });
  });

  it('a new interconnector uses the default imports factor, a new fuel counts as other', () => {
    expect(single({ NUCLEAR: 1000, INTNEW: 1000 })).toBe(27);
    expect(single({ NUCLEAR: 1000, HYDROGEN: 1000 })).toBe(150);
  });

  it('refuses in daytime when NESO embedded solar and wind are missing', () => {
    expect(
      refusal(() =>
        computeGbEstimate({ fuelinst: fuelinstPayload(start(NOON)), embedded: null, now: NOON }),
      ),
    ).toBe('embedded_missing_daytime');
    expect(
      refusal(() =>
        computeGbEstimate({
          fuelinst: fuelinstPayload(start(NOON)),
          embedded: embeddedPayload(null, 800),
          now: NOON,
        }),
      ),
    ).toBe('embedded_missing_daytime');
    // Embedded rows for another settlement period are as good as missing.
    expect(
      refusal(() =>
        computeGbEstimate({
          fuelinst: fuelinstPayload(start(NOON)),
          embedded: embeddedPayload(4000, 800, { settlementPeriod: 3 }),
          now: NOON,
        }),
      ),
    ).toBe('embedded_missing_daytime');
  });

  it('at night, missing embedded figures are allowed (no solar) and flagged', () => {
    const e = computeGbEstimate({
      fuelinst: fuelinstPayload(start(NIGHT)),
      embedded: null,
      now: NIGHT,
    });
    expect(e.embeddedIncluded).toBe(false);
    expect(e.intensity).toBe(Math.round(4_707_000 / 23_000));
  });

  it('refuses a missing, partial or stale FUELINST snapshot', () => {
    expect(refusal(() => computeGbEstimate({ fuelinst: null, embedded: null, now: NIGHT }))).toBe(
      'fuelinst_unavailable',
    );
    expect(refusal(() => computeGbEstimate({ fuelinst: {}, embedded: null, now: NIGHT }))).toBe(
      'fuelinst_unavailable',
    );
    const partial = fuelinstPayload(start(NIGHT), { CCGT: 1000, WIND: 500 });
    expect(
      refusal(() => computeGbEstimate({ fuelinst: partial, embedded: null, now: NIGHT })),
    ).toBe('fuelinst_unavailable');
    const old = new Date(NIGHT.getTime() - 25 * 60_000).toISOString();
    expect(
      refusal(() =>
        computeGbEstimate({
          fuelinst: fuelinstPayload(old),
          embedded: embeddedPayload(0, 0),
          now: NIGHT,
        }),
      ),
    ).toBe('fuelinst_stale');
  });

  it('refuses when nothing is supplying GB', () => {
    expect(single.bind(null, {})).toThrow(GbEstimateUnavailableError);
  });
});

describe('isSolarDaytime (London time)', () => {
  it.each([
    ['2026-12-20T04:59:00Z', false],
    ['2026-12-20T05:00:00Z', true],
    ['2026-12-20T20:59:00Z', true],
    ['2026-12-20T21:00:00Z', false],
    // BST: 04:30 UTC is 05:30 in London.
    ['2026-06-21T04:30:00Z', true],
  ])('%s -> %s', (at, expected) => {
    expect(isSolarDaytime(Date.parse(at))).toBe(expected);
  });
});

describe('fetchGbEstimate', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(fuelinst: () => Response, embedded: () => Response) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        new URL(url).host === 'data.elexon.co.uk' ? fuelinst() : embedded(),
      ),
    );
  }

  it('asks Elexon for a FUELINST window and NESO for its embedded forecast', async () => {
    stub(
      () => Response.json(fuelinstPayload(start(NIGHT))),
      () => Response.json(embeddedPayload(0, 1000)),
    );
    const e = await fetchGbEstimate(undefined, NIGHT);
    expect(e.intensity).toBe(SNAPSHOT_EXPECTED_INTENSITY);
    const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes('/datasets/FUELINST?publishDateTimeFrom='))).toBe(true);
    expect(urls.some((u) => u.startsWith('https://api.neso.energy/'))).toBe(true);
  });

  it('Elexon down: refuses with fuelinst_unavailable', async () => {
    stub(
      () => new Response('nope', { status: 503 }),
      () => Response.json(embeddedPayload(0, 1000)),
    );
    await expect(fetchGbEstimate(undefined, NIGHT)).rejects.toMatchObject({
      reason: 'fuelinst_unavailable',
    });
  });

  it('NESO portal down in daytime: refuses rather than skew the figure', async () => {
    stub(
      () => Response.json(fuelinstPayload(start(NOON))),
      () => new Response('down', { status: 500 }),
    );
    await expect(fetchGbEstimate(undefined, NOON)).rejects.toMatchObject({
      reason: 'embedded_missing_daytime',
    });
  });
});

describe('estimates are never saved as figures', () => {
  const estimate = (asOf: string): GbEstimate => ({
    source: 'elexon',
    intensity: 150,
    index: 'moderate',
    asOf,
    from: asOf,
    to: asOf,
    generationmix: [],
    embeddedIncluded: true,
  });

  it('the persister keeps NESO queries and drops the GB estimate', () => {
    const qc = new QueryClient();
    qc.setQueryData(['national'], { intensity: { forecast: 150 } });
    qc.setQueryData(GB_ESTIMATE_QUERY_KEY, estimate(new Date().toISOString()));
    const keys = dehydrate(qc, { shouldDehydrateQuery: shouldPersistQuery }).queries.map(
      (q) => q.queryKey[0],
    );
    expect(keys).toContain('national');
    expect(keys).not.toContain(GB_ESTIMATE_QUERY_KEY[0]);
  });

  it('an estimate older than 30 minutes is not shown', () => {
    const now = NIGHT.getTime();
    expect(isFreshGbEstimate(estimate(new Date(now - 10 * 60_000).toISOString()), now)).toBe(true);
    expect(isFreshGbEstimate(estimate(new Date(now - 31 * 60_000).toISOString()), now)).toBe(false);
    expect(isFreshGbEstimate(undefined, now)).toBe(false);
  });
});

describe('fixture sanity', () => {
  it('has the exporting and pumping rows the formula tests rely on', () => {
    expect(SNAPSHOT_FUELS['INTNSL']).toBeLessThan(0);
    expect(SNAPSHOT_FUELS['PS']).toBeLessThan(0);
  });
});
