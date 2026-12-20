// Live GB carbon intensity estimate from Elexon grid data, used only while
// NESO's Carbon Intensity API is down (5xx, timeout, network error or an
// empty {} reply). Elexon has no forecast, so this covers "now" only.
//
// Sources (public, no key, CORS open):
// - Elexon Insights FUELINST: metered transmission generation by fuel and
//   interconnector flows, every 5 minutes. Exports show as negative MW.
// - NESO Data Portal embedded solar and wind forecast for the current half
//   hour (small-scale generation is not metered live).
// Parsing mirrors the grid-demand edge function (see elexonGridData.ts).
import {
  appFuelFor,
  embeddedForPeriod,
  embeddedForecastUrl,
  fuelinstUrl,
  latestFuelinstSnapshot,
  MIX_FUELS,
  MIX_MAX_AGE_MINUTES,
  type MixFuel,
} from '@/lib/elexonGridData';
import { defaultShouldDehydrateQuery, type Query } from '@tanstack/react-query';
import { fetchWithTimeout, IMPORTS_FACTOR, type GenerationMix } from '@/lib/carbonApi';
import { LONDON_TZ } from '@/lib/londonTime';
import { nesoBand, type NesoBand } from '@/lib/nesoBand';

/**
 * gCO2/kWh per Elexon fuel type, from NESO's Carbon Intensity methodology
 * (Table 1). Pumped storage, nuclear, hydro, wind and solar are 0.
 */
export const ELEXON_FUEL_FACTORS: Readonly<Record<string, number>> = {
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
};

/**
 * gCO2/kWh for imports, by interconnector country (NESO defaults): France 53,
 * Belgium 179, Netherlands 474, Ireland 458, Norway, Denmark and Greenlink 0.
 */
export const INTERCONNECTOR_FACTORS: Readonly<Record<string, number>> = {
  INTFR: 53,
  INTIFA2: 53,
  INTELEC: 53,
  INTNEM: 179,
  INTNED: 474,
  INTIRL: 458,
  INTEW: 458,
  INTNSL: 0,
  INTVKL: 0,
  INTGRNL: 0,
};

/** A fuel type Elexon adds later counts as "other" (300) until it is listed. */
const UNKNOWN_FUEL_FACTOR = 300;
/** A new interconnector uses the app's default imports factor until it is listed. */
const UNKNOWN_INTERCONNECTOR_FACTOR = IMPORTS_FACTOR;

/** London hours when embedded solar can be large (covers long summer days). */
const SOLAR_HOURS = { from: 5, to: 21 } as const;

const HALF_HOUR_MS = 30 * 60 * 1000;

export type GbEstimateRefusal =
  'fuelinst_unavailable' | 'fuelinst_stale' | 'embedded_missing_daytime' | 'no_supply';

export class GbEstimateUnavailableError extends Error {
  constructor(public readonly reason: GbEstimateRefusal) {
    super(`GB estimate unavailable: ${reason}`);
    this.name = 'GbEstimateUnavailableError';
  }
}

/** A GB-wide reading worked out by GridSense from Elexon data. Never a NESO or regional figure. */
export interface GbEstimate {
  source: 'elexon';
  /** gCO2/kWh, rounded. */
  intensity: number;
  index: NesoBand;
  /** Start of the 5-minute FUELINST interval the figures describe (ISO, UTC). */
  asOf: string;
  /** The half hour containing asOf, so it lines up with NESO's slots. */
  from: string;
  to: string;
  /** Shares of supply (GB generation, imports and embedded solar and wind), same fuels as NESO. */
  generationmix: GenerationMix[];
  /** False only at night when NESO's embedded figures were missing (solar is 0 then). */
  embeddedIncluded: boolean;
}

/** True during the London hours when missing embedded solar would skew the figure. */
export function isSolarDaytime(ms: number): boolean {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: LONDON_TZ, hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(ms))
      .find((p) => p.type === 'hour')?.value,
  );
  return Number.isFinite(hour) && hour >= SOLAR_HOURS.from && hour < SOLAR_HOURS.to;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Work out GB carbon intensity from a FUELINST response and NESO's embedded
 * forecast (either may be null when its request failed):
 *
 *   intensity = sum(MW x factor) / (GB generation + imports + embedded - exports)
 *
 * GB generation counts positive output only (pumping is consumption). Imports
 * use each interconnector's country factor; exports (negative MW) only reduce
 * the demand the emissions are spread over. Throws GbEstimateUnavailableError
 * rather than return a figure it can't stand behind.
 */
export function computeGbEstimate({
  fuelinst,
  embedded,
  now,
}: {
  fuelinst: unknown;
  embedded: unknown;
  now: Date;
}): GbEstimate {
  const snap = fuelinst == null ? null : latestFuelinstSnapshot(fuelinst);
  if (!snap) throw new GbEstimateUnavailableError('fuelinst_unavailable');
  const startMs = Date.parse(snap.startTime);
  if ((now.getTime() - startMs) / 60_000 > MIX_MAX_AGE_MINUTES) {
    throw new GbEstimateUnavailableError('fuelinst_stale');
  }

  const emb =
    embedded == null
      ? null
      : embeddedForPeriod(embedded, snap.settlementDate, snap.settlementPeriod);
  // Daytime solar is several GW: without it the figure would read far too high.
  if (!emb && isSolarDaytime(startMs)) {
    throw new GbEstimateUnavailableError('embedded_missing_daytime');
  }

  const mw = Object.fromEntries(MIX_FUELS.map((f) => [f, 0])) as Record<MixFuel, number>;
  let grams = 0;
  let exportsMW = 0;
  for (const [rawType, gen] of Object.entries(snap.byFuelType)) {
    const type = rawType.toUpperCase();
    if (type.startsWith('INT')) {
      if (gen < 0) {
        exportsMW += -gen;
        continue;
      }
      mw.imports += gen;
      grams += gen * (INTERCONNECTOR_FACTORS[type] ?? UNKNOWN_INTERCONNECTOR_FACTOR);
      continue;
    }
    if (gen <= 0) continue;
    mw[appFuelFor(type)] += gen;
    grams += gen * (ELEXON_FUEL_FACTORS[type] ?? UNKNOWN_FUEL_FACTOR);
  }
  mw.solar += emb?.solarMW ?? 0;
  mw.wind += emb?.windMW ?? 0;

  const supplyMW = MIX_FUELS.reduce((s, f) => s + mw[f], 0);
  const demandMW = supplyMW - exportsMW;
  if (supplyMW <= 0 || demandMW <= 0) throw new GbEstimateUnavailableError('no_supply');

  const intensity = Math.round(grams / demandMW);
  const from = Math.floor(startMs / HALF_HOUR_MS) * HALF_HOUR_MS;
  return {
    source: 'elexon',
    intensity,
    index: nesoBand(intensity),
    asOf: snap.startTime,
    from: new Date(from).toISOString(),
    to: new Date(from + HALF_HOUR_MS).toISOString(),
    generationmix: MIX_FUELS.map((fuel) => ({ fuel, perc: round1((mw[fuel] / supplyMW) * 100) })),
    embeddedIncluded: !!emb,
  };
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetchWithTimeout(url, signal);
  if (!response.ok) throw new Error(`Elexon fallback request failed: ${response.status}`);
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Fetch FUELINST and NESO's embedded forecast and work out the GB estimate.
 * Embedded figures are optional (the daytime guard in computeGbEstimate
 * decides); FUELINST is not.
 */
export async function fetchGbEstimate(
  signal?: AbortSignal,
  now: Date = new Date(),
): Promise<GbEstimate> {
  const [fuelinst, embedded] = await Promise.all([
    getJson(fuelinstUrl(now), signal).catch((error) => {
      if (signal?.aborted) throw error;
      throw new GbEstimateUnavailableError('fuelinst_unavailable');
    }),
    getJson(embeddedForecastUrl(), signal).catch(() => null),
  ]);
  return computeGbEstimate({ fuelinst, embedded, now });
}

/** The estimate is shown for a short while only; older than this and it is dropped. */
export const GB_ESTIMATE_MAX_AGE_MINUTES = 30;

export function isFreshGbEstimate(estimate: GbEstimate | null | undefined, nowMs: number): boolean {
  if (!estimate) return false;
  const at = Date.parse(estimate.asOf);
  return Number.isFinite(at) && (nowMs - at) / 60_000 <= GB_ESTIMATE_MAX_AGE_MINUTES;
}

/** React Query key for the estimate. Kept out of the saved (persisted) cache. */
export const GB_ESTIMATE_QUERY_KEY = ['gb-estimate'] as const;

/** For the query persister: estimates are never saved as "last known" figures. */
export function shouldPersistQuery(query: Query): boolean {
  return defaultShouldDehydrateQuery(query) && query.queryKey[0] !== GB_ESTIMATE_QUERY_KEY[0];
}
