// Grid readings for the phone app, built on the same NESO helpers as the website so both agree.
import {
  getAllRegions,
  getCurrentIntensity,
  getGenerationMix,
  getNationalHistoryAndForecast,
  getRegionalForecastById,
  getRegionalIntensity,
  getRegionalIntensityById,
  nesoTime,
  pickLiveIntensity,
  type GenerationMix,
} from '@/lib/carbonApi';
import { apiError } from '@/lib/api-route';
import { isNorthernIrelandPostcode, isValidPostcode } from '@/lib/postcode';

export const NATIONAL_REGION_ID = 0;
const NATIONAL_NAME = 'Great Britain';
const BANDS = ['very low', 'low', 'moderate', 'high', 'very high'] as const;
type Band = (typeof BANDS)[number];

function iso(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw apiError(502, 'The grid reading had an unreadable time');
  return new Date(ms).toISOString();
}

function band(value: unknown): Band {
  return BANDS.find((b) => b === value) ?? 'moderate';
}

function mixOf(mix: GenerationMix[] | undefined) {
  return (mix ?? [])
    .filter((m) => typeof m.fuel === 'string' && Number.isFinite(m.perc))
    .map((m) => ({ fuel: m.fuel, percent: m.perc }));
}

async function upstream<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    console.error('NESO request failed', error);
    throw apiError(502, 'The grid data service is not answering');
  }
}

/** Region id for a GB postcode or outward code. */
export async function regionIdForPostcode(postcode: string): Promise<number> {
  if (isNorthernIrelandPostcode(postcode)) {
    throw apiError(400, 'GridSense covers Great Britain only');
  }
  if (!isValidPostcode(postcode)) throw apiError(400, 'That does not look like a GB postcode');
  const region = await upstream(() => getRegionalIntensity(postcode));
  if (!region || typeof region.regionid !== 'number') {
    throw apiError(404, 'No grid region was found for that postcode');
  }
  return region.regionid;
}

export async function gridNow(regionId: number) {
  if (regionId === NATIONAL_REGION_ID) {
    // The mix is a detail: if only /generation fails, still send the reading.
    const [slot, mix] = await upstream(() =>
      Promise.all([getCurrentIntensity(), getGenerationMix().catch(() => [] as GenerationMix[])]),
    );
    const intensity = pickLiveIntensity(slot.intensity);
    if (intensity === null) throw apiError(502, 'No current grid reading is available');
    return {
      regionId: NATIONAL_REGION_ID,
      regionName: NATIONAL_NAME,
      from: iso(slot.from),
      to: iso(slot.to),
      intensity,
      band: band(slot.intensity.index),
      mix: mixOf(mix),
    };
  }
  const region = await upstream(() => getRegionalIntensityById(regionId));
  const slot = region?.data?.[0];
  const intensity = pickLiveIntensity(slot?.intensity);
  if (!slot || intensity === null) throw apiError(502, 'No current grid reading is available');
  return {
    regionId: region.regionid,
    regionName: region.shortname,
    from: iso(slot.from),
    to: iso(slot.to),
    intensity,
    band: band(slot.intensity.index),
    mix: mixOf(slot.generationmix),
  };
}

export async function gridForecast(regionId: number) {
  const now = Date.now();
  const raw = await upstream(() =>
    regionId === NATIONAL_REGION_ID
      ? getNationalHistoryAndForecast(nesoTime(now), nesoTime(now + 48 * 60 * 60 * 1000))
      : getRegionalForecastById(regionId),
  );
  const slots = raw
    .filter((s) => Number.isFinite(s?.intensity?.forecast) && Date.parse(s.to) > now)
    .map((s) => ({
      from: iso(s.from),
      to: iso(s.to),
      intensity: s.intensity.forecast,
      band: band(s.intensity.index),
    }))
    .sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  // NESO always publishes the next 48 hours; none means its feed is failing,
  // and an empty 200 would replace the phone's saved forecast with nothing.
  if (slots.length === 0) throw apiError(502, 'No forecast is available right now');
  return slots;
}

/** The 14 GB distribution regions, cleanest first. */
export async function gridRegions() {
  const regions = await upstream(() => getAllRegions());
  const ranked = regions
    .filter((r) => r.regionid >= 1 && r.regionid <= 14 && Number.isFinite(r.intensity?.forecast))
    .map((r) => ({
      regionId: r.regionid,
      regionName: r.shortname,
      intensity: r.intensity.forecast,
      band: band(r.intensity.index),
    }))
    .sort((a, b) => a.intensity - b.intensity || a.regionId - b.regionId);
  if (ranked.length === 0) throw apiError(502, 'No regional readings are available right now');
  return ranked;
}
