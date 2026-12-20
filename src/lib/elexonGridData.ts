/**
 * MIRROR of the parsing in supabase/functions/_shared/grid-demand.ts (the Deno
 * copy used by the grid-demand edge function), written to this app's stricter
 * compiler settings. Keep the two in step: elexonGridData.test.ts checks they
 * agree on recorded payloads.
 *
 * Elexon Insights (BMRS) FUELINST: transmission generation by fuel and
 * interconnector flows, every 5 minutes. NESO Data Portal embedded solar and
 * wind forecast (resource db6c038f-...): small-scale output for the current
 * half hour, which is not metered live. Both are public with open CORS.
 */

export const ELEXON_BASE = 'https://data.elexon.co.uk/bmrs/api/v1';
export const NESO_CKAN_BASE = 'https://api.neso.energy/api/3/action';
export const NESO_EMBEDDED_FORECAST_RESOURCE = 'db6c038f-98af-4570-ab60-24d71ebd0ae5';

/** FUELINST lands every 5 min with a ~5-10 min lag; 20 min = several missed publications. */
export const MIX_MAX_AGE_MINUTES = 20;
/** The current settlement period must be within the first N rows of NESO's latest run. */
export const EMBEDDED_MAX_RUN_OFFSET = 8;

/** Same fuel ids as the Carbon Intensity API's generation mix. */
export const MIX_FUELS = [
  'biomass',
  'coal',
  'imports',
  'gas',
  'nuclear',
  'other',
  'hydro',
  'solar',
  'wind',
] as const;
export type MixFuel = (typeof MIX_FUELS)[number];

export function fuelinstUrl(now: Date, windowMinutes = 45): string {
  const from = new Date(now.getTime() - windowMinutes * 60_000).toISOString();
  const params = new URLSearchParams({
    publishDateTimeFrom: from,
    publishDateTimeTo: now.toISOString(),
    format: 'json',
  });
  return `${ELEXON_BASE}/datasets/FUELINST?${params}`;
}

export function embeddedForecastUrl(): string {
  const params = new URLSearchParams({
    resource_id: NESO_EMBEDDED_FORECAST_RESOURCE,
    limit: String(EMBEDDED_MAX_RUN_OFFSET),
    sort: '_id asc',
  });
  return `${NESO_CKAN_BASE}/datastore_search?${params}`;
}

export interface FuelinstSnapshot {
  /** Start of the 5-minute interval the figures describe (ISO, UTC). */
  startTime: string;
  publishTime: string;
  settlementDate: string;
  settlementPeriod: number;
  /** MW by Elexon fuel type (interconnectors and pumped storage can be negative). */
  byFuelType: Record<string, number>;
}

interface FuelinstRow {
  startTime: string;
  publishTime: string;
  settlementDate: string;
  settlementPeriod: number;
  fuelType: string;
  generation: number;
}

function isFuelinstRow(r: unknown): r is FuelinstRow {
  const x = r as Partial<FuelinstRow> | null;
  return (
    !!x &&
    typeof x.startTime === 'string' &&
    typeof x.publishTime === 'string' &&
    typeof x.settlementDate === 'string' &&
    typeof x.settlementPeriod === 'number' &&
    typeof x.fuelType === 'string' &&
    typeof x.generation === 'number' &&
    Number.isFinite(x.generation)
  );
}

/** A snapshot needs the big fuels present, otherwise it is a partial publication. */
const REQUIRED_FUEL_TYPES = ['CCGT', 'NUCLEAR', 'WIND', 'BIOMASS'];

/**
 * Latest complete 5-minute snapshot from a FUELINST response ({ data: [...] }
 * or a bare array). Revisions: the newest publishTime wins.
 */
export function latestFuelinstSnapshot(payload: unknown): FuelinstSnapshot | null {
  const rows = Array.isArray(payload) ? payload : (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows)) return null;

  const byStart = new Map<string, Map<string, FuelinstRow>>();
  for (const r of rows) {
    if (!isFuelinstRow(r)) continue;
    const fuels = byStart.get(r.startTime) ?? new Map<string, FuelinstRow>();
    const prev = fuels.get(r.fuelType);
    if (!prev || Date.parse(r.publishTime) > Date.parse(prev.publishTime)) fuels.set(r.fuelType, r);
    byStart.set(r.startTime, fuels);
  }

  const starts = [...byStart.keys()].sort((a, b) => Date.parse(b) - Date.parse(a));
  for (const start of starts) {
    const fuels = byStart.get(start);
    if (!fuels || !REQUIRED_FUEL_TYPES.every((f) => fuels.has(f))) continue;
    const list = [...fuels.values()];
    const first = list[0];
    if (!first) continue;
    const latestPublish = list.reduce(
      (m, r) => (Date.parse(r.publishTime) > Date.parse(m) ? r.publishTime : m),
      first.publishTime,
    );
    return {
      startTime: new Date(start).toISOString(),
      publishTime: new Date(latestPublish).toISOString(),
      settlementDate: first.settlementDate,
      settlementPeriod: first.settlementPeriod,
      byFuelType: Object.fromEntries(list.map((r) => [r.fuelType, r.generation])),
    };
  }
  return null;
}

/** Elexon fuel type to app fuel id. Interconnectors (INT*) are handled separately. */
export function appFuelFor(fuelType: string): MixFuel {
  switch (fuelType.toUpperCase()) {
    case 'CCGT':
    case 'OCGT':
      return 'gas';
    case 'COAL':
      return 'coal';
    case 'NUCLEAR':
      return 'nuclear';
    case 'WIND':
      return 'wind';
    case 'BIOMASS':
      return 'biomass';
    case 'NPSHYD':
      return 'hydro';
    // Pumped storage releases stored energy, so it is not counted as hydro.
    default:
      return 'other';
  }
}

export interface EmbeddedEstimate {
  solarMW: number;
  windMW: number;
  settlementDate: string;
  settlementPeriod: number;
}

/** NESO's embedded estimate for one settlement period, only near the start of its latest run. */
export function embeddedForPeriod(
  payload: unknown,
  settlementDate: string,
  settlementPeriod: number,
): EmbeddedEstimate | null {
  const body = payload as { success?: boolean; result?: { records?: unknown } } | null;
  if (body?.success === false) return null;
  const records = body?.result?.records;
  if (!Array.isArray(records)) return null;
  const sorted = [...records].sort(
    (a, b) => Number((a as { _id?: number })._id) - Number((b as { _id?: number })._id),
  );
  for (const raw of sorted.slice(0, EMBEDDED_MAX_RUN_OFFSET)) {
    const r = raw as Record<string, unknown>;
    const date = r['SETTLEMENT_DATE'];
    if (typeof date !== 'string' || date.slice(0, 10) !== settlementDate) continue;
    if (Number(r['SETTLEMENT_PERIOD']) !== settlementPeriod) continue;
    const solarRaw = r['EMBEDDED_SOLAR_FORECAST'];
    const windRaw = r['EMBEDDED_WIND_FORECAST'];
    if (solarRaw == null || windRaw == null) return null;
    const solar = Number(solarRaw);
    const wind = Number(windRaw);
    if (!Number.isFinite(solar) || !Number.isFinite(wind) || solar < 0 || wind < 0) return null;
    return { solarMW: solar, windMW: wind, settlementDate, settlementPeriod };
  }
  return null;
}
