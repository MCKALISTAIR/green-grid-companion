import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getAllRegions,
  getCurrentIntensity,
  getGenerationMix,
  getNationalHistoryAndForecast,
  getRegionalForecastById,
  getRegionalHistoryAndForecast,
  getRegionalIntensity,
  getRegionalIntensityById,
  isNesoRequestFailure,
  NesoEmptyResponseError,
} from '@/lib/carbonApi';
import { isUpstreamFailure } from '@/lib/upstreamOutage';

// NESO outage, 20 Dec 2026: /intensity answered 500 while /regional, /generation
// and /regional/postcode/EH12 answered 200 with an empty `{}`. Every fetcher must
// reject (so React Query keeps its last good data) and count as NESO failing.

afterEach(() => vi.unstubAllGlobals());

const reply = (body: string, status = 200) =>
  vi.fn(
    async () => new Response(body, { status, headers: { 'content-type': 'application/json' } }),
  );

const FETCHERS: [string, () => Promise<unknown>][] = [
  ['national intensity', () => getCurrentIntensity()],
  ['generation mix', () => getGenerationMix()],
  ['all regions', () => getAllRegions()],
  ['region by id', () => getRegionalIntensityById(16)],
  ['postcode lookup', () => getRegionalIntensity('EH12 5AB')],
  ['regional forecast', () => getRegionalForecastById(16)],
  ['regional history', () => getRegionalHistoryAndForecast(16, 'a', 'b')],
  ['national history', () => getNationalHistoryAndForecast('a', 'b')],
];

describe('NESO outage: HTTP 200 with an empty {} body', () => {
  it.each(FETCHERS)('%s rejects as a NESO failure', async (_name, call) => {
    vi.stubGlobal('fetch', reply('{}'));
    const err = await call().catch((e) => e);
    expect(err).toBeInstanceOf(NesoEmptyResponseError);
    expect(isNesoRequestFailure(err)).toBe(true);
    expect(isUpstreamFailure(err)).toBe(true);
  });
});

describe('NESO outage: malformed or missing-field 200s', () => {
  it.each(FETCHERS)('%s rejects a body that is not JSON', async (_name, call) => {
    vi.stubGlobal('fetch', reply('<html>Service Unavailable</html>'));
    const err = await call().catch((e) => e);
    expect(err).toBeInstanceOf(NesoEmptyResponseError);
  });

  it.each([
    ['data is not a list', '{"data":{"oops":true}}'],
    ['row has no intensity', '{"data":[{"from":"2026-12-20T12:00Z","to":"2026-12-20T12:30Z"}]}'],
    ['data is null', '{"data":null}'],
  ])('national intensity rejects when %s', async (_why, body) => {
    vi.stubGlobal('fetch', reply(body));
    await expect(getCurrentIntensity()).rejects.toBeInstanceOf(NesoEmptyResponseError);
  });

  it('an empty regions list is a failure, never "GB has no regions"', async () => {
    vi.stubGlobal('fetch', reply('{"data":[{"from":"a","to":"b","regions":[]}]}'));
    await expect(getAllRegions()).rejects.toBeInstanceOf(NesoEmptyResponseError);
  });

  it('a region with no half-hour rows is a failure', async () => {
    vi.stubGlobal('fetch', reply('{"data":[{"regionid":16,"shortname":"Scotland","data":[]}]}'));
    await expect(getRegionalIntensityById(16)).rejects.toBeInstanceOf(NesoEmptyResponseError);
  });

  it('drops structurally broken forecast rows but keeps good ones', async () => {
    const good = {
      from: '2026-12-20T12:00Z',
      to: '2026-12-20T12:30Z',
      intensity: { forecast: 120, index: 'moderate' },
    };
    vi.stubGlobal(
      'fetch',
      reply(JSON.stringify({ data: { regionid: 16, data: [good, { from: 'x' }, null] } })),
    );
    await expect(getRegionalForecastById(16)).resolves.toEqual([good]);
  });

  it('an unknown postcode (a real, empty list) is still not an outage', async () => {
    vi.stubGlobal('fetch', reply('{"data":[]}'));
    await expect(getRegionalIntensity('ZZ9 9ZZ')).resolves.toBeUndefined();
  });
});

describe('NESO outage: HTTP 5xx', () => {
  it.each([500, 502, 503])('national intensity %s is a NESO failure', async (status) => {
    vi.stubGlobal('fetch', reply('Internal Server Error', status));
    const err = await getCurrentIntensity().catch((e) => e);
    expect(err.message).toBe(`Failed to fetch national intensity: ${status}`);
    expect(isNesoRequestFailure(err)).toBe(true);
    expect(isUpstreamFailure(err)).toBe(true);
  });

  it('a network error is tagged as NESO not answering', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const err = await getGenerationMix().catch((e) => e);
    expect(isNesoRequestFailure(err)).toBe(true);
  });
});
