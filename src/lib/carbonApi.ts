// UK Carbon Intensity API Integration
import { toOutwardCode } from '@/lib/postcode';

const BASE_URL = 'https://api.carbonintensity.org.uk';

export interface IntensityData {
  from: string;
  to: string;
  intensity: {
    forecast: number;
    actual: number | null;
    index: 'very low' | 'low' | 'moderate' | 'high' | 'very high';
  };
}

export interface GenerationMix {
  fuel: string;
  perc: number;
}

export interface RegionalData {
  regionid: number;
  dnoregion: string;
  shortname: string;
  postcode?: string | undefined;
  data: {
    from: string;
    to: string;
    intensity: {
      forecast: number;
      actual: number | null;
      index: 'very low' | 'low' | 'moderate' | 'high' | 'very high';
    };
    generationmix: GenerationMix[];
  }[];
}

export interface ForecastData {
  from: string;
  to: string;
  intensity: {
    forecast: number;
    actual?: number | null | undefined;
    /**
     * True when `actual` was not published by NESO and GridSense calculated it
     * from the generation mix (calculateIntensityFromMix). The regional API has
     * no actuals, so past regional values are always app estimates.
     */
    actualEstimated?: boolean | undefined;
    index: 'very low' | 'low' | 'moderate' | 'high' | 'very high';
  };
  generationmix?: GenerationMix[] | undefined;
}

/** True when the item's "actual" is a GridSense estimate rather than a NESO figure. */
export function isEstimatedActual(item: Pick<ForecastData, 'intensity'>): boolean {
  return Boolean(item.intensity?.actualEstimated);
}

/** Series label for past values: "Estimate" if any value is an app estimate. */
export function actualSeriesLabel(items: Pick<ForecastData, 'intensity'>[]): 'Actual' | 'Estimate' {
  return items.some(isEstimatedActual) ? 'Estimate' : 'Actual';
}

/**
 * Live "now" intensity for the home hero and alerts.
 *
 * Prefer NESO's published `actual` once it fills for the current half-hour;
 * otherwise use `forecast`. Regional endpoints usually omit actuals, so this
 * mostly improves the national view without changing regional behaviour.
 */
/** True when pickLiveIntensity would return NESO's published actual, not the forecast. */
export function isActualIntensity(
  intensity:
    { forecast?: number | null | undefined; actual?: number | null | undefined } | null | undefined,
): boolean {
  const a = intensity?.actual;
  return typeof a === 'number' && Number.isFinite(a) && a >= 0;
}

export function pickLiveIntensity(
  intensity:
    | {
        forecast?: number | null | undefined;
        actual?: number | null | undefined;
      }
    | null
    | undefined,
): number | null {
  if (!intensity) return null;
  const { actual, forecast } = intensity;
  if (typeof actual === 'number' && Number.isFinite(actual) && actual >= 0) return actual;
  if (typeof forecast === 'number' && Number.isFinite(forecast) && forecast >= 0) return forecast;
  return null;
}

export const REGION_IDS = {
  NATIONAL: 0,
  SCOTLAND: 16,
  ENGLAND: 15,
  WALES: 17,
} as const;

interface RegionConfig {
  id: number;
  name: string;
  postcodes: string[];
}

export const UK_REGIONS_CONFIG: RegionConfig[] = [
  { id: REGION_IDS.NATIONAL, name: 'National', postcodes: ['GB'] },
  { id: REGION_IDS.SCOTLAND, name: 'Scotland', postcodes: ['Scotland'] },
  { id: REGION_IDS.ENGLAND, name: 'England', postcodes: ['England'] },
  { id: REGION_IDS.WALES, name: 'Wales', postcodes: ['Wales'] },
  { id: 1, name: 'North Scotland', postcodes: ['AB', 'IV', 'KW', 'PH', 'ZE', 'HS'] },
  {
    id: 2,
    name: 'South Scotland',
    postcodes: ['EH', 'FK', 'G', 'KA', 'KY', 'ML', 'PA', 'TD', 'DG'],
  },
  { id: 3, name: 'North West England', postcodes: ['M'] },
  { id: 4, name: 'North East England', postcodes: ['NE'] },
  { id: 5, name: 'Yorkshire', postcodes: ['LS'] },
  { id: 6, name: 'North Wales & Merseyside', postcodes: ['LL'] },
  { id: 7, name: 'South Wales', postcodes: ['CF'] },
  { id: 8, name: 'West Midlands', postcodes: ['B'] },
  { id: 9, name: 'East Midlands', postcodes: ['NG'] },
  { id: 10, name: 'East England', postcodes: ['CB'] },
  { id: 11, name: 'South West England', postcodes: ['BS'] },
  { id: 12, name: 'South England', postcodes: ['SO'] },
  { id: 13, name: 'London', postcodes: ['SW', 'SE', 'E', 'EC', 'N', 'NW', 'W', 'WC'] },
  { id: 14, name: 'South East England', postcodes: ['BN'] },
];

export const UK_REGIONS = UK_REGIONS_CONFIG.flatMap((region) =>
  region.postcodes.map((postcode) => ({
    id: region.id,
    name: region.name,
    postcode,
  })),
);

/** Give up on a NESO request after this long; the UI offers a retry. */
export const FETCH_TIMEOUT_MS = 10_000;

export class RequestTimeoutError extends Error {
  constructor() {
    super('Request timed out');
    this.name = 'RequestTimeoutError';
  }
}

/**
 * Errors where the Carbon Intensity API request itself failed: a network error
 * to that host or an HTTP 5xx (timeouts are RequestTimeoutError). Tagged where
 * they're thrown, without changing the error's type or message, so the hero
 * only says "NESO isn't answering" when NESO really didn't (BH-80).
 */
const nesoRequestFailures = new WeakSet<object>();

/**
 * NESO answered 200 but the body was empty (`{}`), not JSON, or missing the
 * fields we read. Seen in the Dec 2026 outage: /regional and /generation sent
 * `{}` while /intensity sent 500. Thrown so the query fails and keeps its last
 * good data, rather than resolving with nothing and replacing it.
 */
export class NesoEmptyResponseError extends Error {
  constructor(what: string) {
    super(`NESO sent no usable data for ${what}`);
    this.name = 'NesoEmptyResponseError';
    nesoRequestFailures.add(this);
  }
}

/** True for a timeout, network error, 5xx or empty 200 from the Carbon Intensity API. */
export function isNesoRequestFailure(error: unknown): boolean {
  return (
    error instanceof RequestTimeoutError ||
    (typeof error === 'object' && error !== null && nesoRequestFailures.has(error))
  );
}

/**
 * fetch with the caller's AbortSignal plus a hard timeout. A hung request used
 * to leave the UI loading for 90s+ (retry: 2, no timeout).
 */
export async function fetchWithTimeout(
  url: string,
  signal?: AbortSignal,
  timeoutMs: number = FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (e) {
    if (timedOut) throw new RequestTimeoutError();
    // A network error to the host (not the caller cancelling the query).
    if (!signal?.aborted && typeof e === 'object' && e !== null) nesoRequestFailures.add(e);
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

const fetchWithNoCache = (url: string, signal?: AbortSignal) => fetchWithTimeout(url, signal);

/** Throw a readable error for non-2xx (incl. "429 Too many requests"). */
function assertOk(response: Response, what: string): void {
  if (response.ok) return;
  if (response.status === 429) throw new Error(`Too many requests (${what}: 429)`);
  // `status` lets callers tell NESO's "no postcode match" (400) from an outage.
  const error = Object.assign(new Error(`Failed to fetch ${what}: ${response.status}`), {
    status: response.status,
  });
  if (response.status >= 500) nesoRequestFailures.add(error);
  throw error;
}

/**
 * NESO's "current" endpoints (/intensity, /regional/regionid/{id}, /regional,
 * /generation) serve the last half hour that has finished, not the open one:
 * at 20:52 they return 20:00-20:30. Shown as "now", the reading was 30-60 min
 * old even straight after a refresh (BH-136). Ask for the open half hour by
 * time instead, and fall back to the old endpoint only when that comes back empty.
 */
export function nesoTime(ms: number): string {
  return new Date(ms).toISOString().slice(0, 16) + 'Z';
}

/** Parse JSON, or null when the body isn't JSON (the caller then falls back). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- NESO bodies are checked field by field.
async function readJson(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** `{now}/{now + 30 min}`: NESO returns the half hour(s) overlapping that span. */
function openSlotRange(nowMs: number): string {
  return `${nesoTime(nowMs)}/${nesoTime(nowMs + 30 * 60 * 1000)}`;
}

/** The slot whose [from, to) contains `nowMs`, else the first one. */
export function pickOpenSlot<T extends { from: string; to: string }>(
  slots: T[] | undefined | null,
  nowMs: number = Date.now(),
): T | undefined {
  if (!Array.isArray(slots) || slots.length === 0) return undefined;
  const open = slots.find((s) => {
    const f = Date.parse(s.from);
    const t = Date.parse(s.to);
    return Number.isFinite(f) && Number.isFinite(t) && f <= nowMs && nowMs < t;
  });
  return open ?? slots[0];
}

/* eslint-disable @typescript-eslint/no-explicit-any -- NESO bodies are checked field by field. */
/**
 * A half-hour row: times plus an intensity object. Its figures may still be
 * null (no reading yet); callers already handle that, so only shape is checked.
 */
function isSlot(value: any): value is IntensityData {
  return (
    !!value &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    !!value.intensity &&
    typeof value.intensity === 'object'
  );
}

/** A region object as /regional and /regional/postcode send it. */
function isRegion(value: any): value is RegionalData {
  return !!value && typeof value === 'object' && Number.isFinite(value.regionid);
}

/**
 * A list of half-hour rows. A missing list (`{}`) is an upstream failure; an
 * empty list is kept as NESO's answer for that window.
 */
function slotList(value: any, what: string): ForecastData[] {
  if (!Array.isArray(value)) throw new NesoEmptyResponseError(what);
  return value.filter(isSlot) as ForecastData[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// Get current national intensity
export async function getCurrentIntensity(signal?: AbortSignal): Promise<IntensityData> {
  const now = Date.now();
  const timed = await fetchWithNoCache(`${BASE_URL}/intensity/${openSlotRange(now)}`, signal);
  const open = timed.ok
    ? pickOpenSlot<IntensityData>((await readJson(timed))?.data, now)
    : undefined;
  if (open?.intensity) return open;
  return getLastFinishedIntensity(signal);
}

async function getLastFinishedIntensity(signal?: AbortSignal): Promise<IntensityData> {
  const response = await fetchWithNoCache(`${BASE_URL}/intensity`, signal);
  assertOk(response, 'national intensity');
  const data = await readJson(response);
  const first = Array.isArray(data?.data) ? data.data[0] : undefined;
  if (!isSlot(first)) throw new NesoEmptyResponseError('national intensity');
  return first;
}

// Get intensity for a specific postcode
export async function getRegionalIntensity(
  postcode: string,
  signal?: AbortSignal,
): Promise<RegionalData> {
  const cleanPostcode = toOutwardCode(postcode).toUpperCase();
  const response = await fetchWithNoCache(`${BASE_URL}/regional/postcode/${cleanPostcode}`, signal);
  assertOk(response, 'regional data');
  const data = await readJson(response);
  // The API returns data in format: { data: [{ regionid, shortname, data: [...] }] }
  // `{}` is an upstream failure. A real list with no match (an unknown postcode)
  // still comes back as before, so callers can say "postcode not found".
  if (!Array.isArray(data?.data)) throw new NesoEmptyResponseError('regional data');
  return data.data[0];
}

// Get 48hr forecast for a postcode
export async function getRegionalForecast(
  postcode: string,
  signal?: AbortSignal,
): Promise<ForecastData[]> {
  const cleanPostcode = toOutwardCode(postcode).toUpperCase();
  const now = new Date().toISOString();
  const response = await fetchWithNoCache(
    `${BASE_URL}/regional/intensity/${now}/fw48h/postcode/${cleanPostcode}`,
    signal,
  );
  assertOk(response, 'forecast');
  const json = await readJson(response);
  // The API response structure is: { data: { regionid, shortname, data: [...] } }
  return slotList(json?.data?.data, 'forecast');
}

// Get 48hr forecast for a region ID
export async function getRegionalForecastById(
  regionId: number,
  signal?: AbortSignal,
): Promise<ForecastData[]> {
  const now = new Date().toISOString();
  // Valid endpoint format: /regional/intensity/{from}/fw48h/regionid/{regionid}
  const response = await fetchWithNoCache(
    `${BASE_URL}/regional/intensity/${now}/fw48h/regionid/${regionId}`,
    signal,
  );
  assertOk(response, 'forecast');
  const json = await readJson(response);
  // Response: { data: { regionid, ... data: [] } }
  return slotList(json?.data?.data, 'forecast');
}

// Get 48hr forecast + history for a region ID
export async function getRegionalHistoryAndForecast(
  regionId: number,
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<ForecastData[]> {
  // Endpoint: /regional/intensity/{from}/{to}/regionid/{regionid}
  const response = await fetchWithNoCache(
    `${BASE_URL}/regional/intensity/${from}/${to}/regionid/${regionId}`,
    signal,
  );
  assertOk(response, 'history/forecast');
  const json = await readJson(response);
  const data = slotList(json?.data?.data, 'history/forecast');

  // Backfill 'actual' if missing, using generation mix, for half-hours that have
  // already happened. Future rows keep NESO's forecast only: backfilling them made
  // the hourly chart's bar (estimate) disagree with its tooltip (forecast).
  // Only when there is a real mix to work from: an empty or missing mix stays
  // null (never a fake 0).
  const nowMs = Date.now();
  return data.map((item) => {
    const endMs = Date.parse(item.to);
    const hasEnded = Number.isFinite(endMs) ? endMs <= nowMs : false;
    if (hasEnded && (item.intensity.actual === undefined || item.intensity.actual === null)) {
      const mix = item.generationmix;
      if (hasUsableMix(mix)) {
        item.intensity.actual = calculateIntensityFromMix(mix, regionId);
        item.intensity.actualEstimated = true;
      }
    }
    return item;
  });
}

function hasUsableMix(mix: GenerationMix[] | undefined): mix is GenerationMix[] {
  if (!Array.isArray(mix) || mix.length === 0) return false;
  const total = mix.reduce((sum, m) => sum + (Number.isFinite(m?.perc) ? m.perc : 0), 0);
  return total > 0;
}

// Get National history + forecast
export async function getNationalHistoryAndForecast(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<ForecastData[]> {
  // Endpoint: /intensity/{from}/{to}
  const response = await fetchWithNoCache(`${BASE_URL}/intensity/${from}/${to}`, signal);
  assertOk(response, 'national history');
  const json = await readJson(response);
  return slotList(json?.data, 'national history');
}

// Get intensity for a specific region ID
export async function getRegionalIntensityById(
  regionId: number,
  signal?: AbortSignal,
): Promise<RegionalData> {
  const now = Date.now();
  const timed = await fetchWithNoCache(
    `${BASE_URL}/regional/intensity/${openSlotRange(now)}/regionid/${regionId}`,
    signal,
  );
  // Shape: { data: { regionid, dnoregion, shortname, data: [slot, ...] } }
  const timedJson = timed.ok ? await readJson(timed) : null;
  const region = timedJson?.data;
  const open = pickOpenSlot<RegionalData['data'][number]>(region?.data, now);
  if (region && open?.intensity) return { ...region, data: [open] };

  const response = await fetchWithNoCache(`${BASE_URL}/regional/regionid/${regionId}`, signal);
  assertOk(response, 'regional data');
  const data = await readJson(response);
  const fallback = Array.isArray(data?.data) ? data.data[0] : undefined;
  if (!isRegion(fallback) || !Array.isArray(fallback.data) || !isSlot(fallback.data[0])) {
    throw new NesoEmptyResponseError('regional data');
  }
  return fallback;
}

// Get national generation mix
export async function getGenerationMix(signal?: AbortSignal): Promise<GenerationMix[]> {
  const now = Date.now();
  const timed = await fetchWithNoCache(`${BASE_URL}/generation/${openSlotRange(now)}`, signal);
  const timedJson = timed.ok ? await readJson(timed) : null;
  const open = pickOpenSlot<{
    from: string;
    to: string;
    generationmix?: GenerationMix[] | undefined;
  }>(timedJson?.data, now);
  if (Array.isArray(open?.generationmix)) return open.generationmix;

  const response = await fetchWithNoCache(`${BASE_URL}/generation`, signal);
  assertOk(response, 'generation mix');
  const data = await readJson(response);
  const mix = data?.data?.generationmix;
  if (!Array.isArray(mix)) throw new NesoEmptyResponseError('generation mix');
  return mix;
}

// Interface for items in the /regional endpoint
export interface RegionListItem {
  regionid: number;
  dnoregion: string;
  shortname: string;
  intensity: {
    forecast: number;
    index: 'very low' | 'low' | 'moderate' | 'high' | 'very high';
  };
  generationmix: GenerationMix[];
}

// Get all regions
export async function getAllRegions(signal?: AbortSignal): Promise<RegionListItem[]> {
  const now = Date.now();
  const timed = await fetchWithNoCache(
    `${BASE_URL}/regional/intensity/${openSlotRange(now)}`,
    signal,
  );
  // Shape: { data: [{ from, to, regions: [...] }] }
  const timedJson = timed.ok ? await readJson(timed) : null;
  const open = pickOpenSlot<{ from: string; to: string; regions?: RegionListItem[] | undefined }>(
    timedJson?.data,
    now,
  );
  if (Array.isArray(open?.regions) && open.regions.length > 0) return open.regions;

  const response = await fetchWithNoCache(`${BASE_URL}/regional`, signal);
  assertOk(response, 'regions');
  const data = await readJson(response);
  const regions = Array.isArray(data?.data) ? data.data[0]?.regions : undefined;
  // GB always has regions; an empty list is NESO failing, never "no regions".
  if (!Array.isArray(regions) || regions.length === 0) throw new NesoEmptyResponseError('regions');
  return regions;
}

// Helper to get intensity color class
export function getIntensityColor(index: string): string {
  const colors: Record<string, string> = {
    'very low': 'bg-intensity-very-low',
    low: 'bg-intensity-low',
    moderate: 'bg-intensity-moderate',
    high: 'bg-intensity-high',
    'very high': 'bg-intensity-very-high',
  };
  return colors[index] || 'bg-muted';
}

export function getIntensityTextColor(index: string): string {
  const colors: Record<string, string> = {
    'very low': 'text-intensity-very-low-text',
    low: 'text-intensity-low-text',
    moderate: 'text-intensity-moderate-text',
    high: 'text-intensity-high-text',
    'very high': 'text-intensity-very-high-text',
  };
  return colors[index] || 'text-muted-foreground';
}

// Get fuel color
export function getFuelColor(fuel: string): string {
  const colors: Record<string, string> = {
    wind: 'bg-gen-wind',
    solar: 'bg-gen-solar',
    nuclear: 'bg-gen-nuclear',
    gas: 'bg-gen-gas',
    coal: 'bg-gen-coal',
    hydro: 'bg-gen-hydro',
    biomass: 'bg-gen-biomass',
    imports: 'bg-gen-imports',
    other: 'bg-gen-other',
  };
  return colors[fuel.toLowerCase()] || 'bg-muted';
}

/**
 * Per-fuel carbon intensity factors (gCO₂/kWh), from NESO's Carbon Intensity
 * methodology, Table 1, and the live factors endpoint:
 *   https://github.com/carbon-intensity/methodology/raw/master/Carbon%20Intensity%20Forecast%20Methodology.pdf
 *   https://api.carbonintensity.org.uk/intensity/factors
 *
 * Mapping from the API's generation-mix fuels:
 * - gas: NESO publishes Combined Cycle 394 and Open Cycle 651; the mix only
 *   says "gas", so we use CCGT (394), which supplies almost all GB gas power.
 * - other: NESO "Other" 300. (Oil, 935, isn't a separate fuel in the mix.)
 * - nuclear, hydro, solar, wind (and pumped storage): 0.
 * - imports: NESO has no single import factor. It works one out per
 *   interconnected country each day from ENTSO-E data (defaults: French 53,
 *   Belgian 179, Irish 458, Dutch 474) and the mix doesn't say where imports
 *   came from. Default is the French figure (53). A few regions systematically
 *   disagree with that default vs NESO's own regional forecasts — see
 *   REGION_IMPORTS_FACTOR. Past regional values remain GridSense estimates,
 *   never NESO actuals.
 */
export const IMPORTS_FACTOR = 53;

/**
 * Region-specific imports factors (gCO₂/kWh) where the national default
 * mis-tracks NESO regional forecasts by ≥ ~3 g MAE on average.
 *
 * Calibrated against NESO regional forecast vs mix over two windows
 * (23 Sep–14 Oct 2026). Only stable overrides are listed:
 * - 10 East England ≈ North Sea interconnectors (Irish/Dutch class)
 * - 13 London ≈ mixed continental interconnectors
 * - 4 North East England ≈ slightly cleaner than French default
 *
 * Re-check with `npm run audit:neso` after changing these.
 */
export const REGION_IMPORTS_FACTOR: Readonly<Record<number, number>> = {
  4: 40,
  10: 405,
  13: 120,
};

export const CARBON_FACTORS: Record<string, number> = {
  biomass: 120,
  coal: 937,
  imports: IMPORTS_FACTOR,
  gas: 394,
  nuclear: 0,
  other: 300,
  hydro: 0,
  solar: 0,
  wind: 0,
};

/** Imports factor for a NESO region id; falls back to the French default. */
export function importsFactorForRegion(regionId?: number | null): number {
  if (regionId == null) return IMPORTS_FACTOR;
  return REGION_IMPORTS_FACTOR[regionId] ?? IMPORTS_FACTOR;
}

/** Full factor table for a region (only `imports` may differ from the default). */
export function carbonFactorsForRegion(regionId?: number | null): Record<string, number> {
  const imports = importsFactorForRegion(regionId);
  if (imports === IMPORTS_FACTOR) return CARBON_FACTORS;
  return { ...CARBON_FACTORS, imports };
}

/**
 * Estimate gCO₂/kWh from a generation mix. Pass `regionId` for regional
 * history backfill so high-import regions use a calibrated imports factor.
 */
export function calculateIntensityFromMix(mix: GenerationMix[], regionId?: number | null): number {
  if (!mix || mix.length === 0) return 0;

  const factors = carbonFactorsForRegion(regionId);
  let totalIntensity = 0;
  mix.forEach((source) => {
    const factor = factors[source.fuel] ?? 0;
    // perc is 0-100
    totalIntensity += (source.perc / 100) * factor;
  });

  return Math.round(totalIntensity);
}
