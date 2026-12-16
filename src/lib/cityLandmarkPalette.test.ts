import { describe, expect, it } from 'vitest';
import type { TimeOfDay } from '@/hooks/useTimeOfDay';
import {
  cityWeatherState,
  contrastRatio,
  darkenHex,
  EDINBURGH_CASTLE_AFTER_DARK,
  EDINBURGH_CASTLE_TOKENS,
  getEdinburghCastleColours,
  getLandmarkLight,
  DAY_STORM_EXTRA_DARKEN_L,
  LANDMARK_RIM_SUN,
  mixHex,
  NIGHT_BANK_LIFT,
  NIGHT_BANK_SNOW_LIFT,
  NIGHT_BANK_STONE,
} from './cityLandmarkPalette';

const TIMES: TimeOfDay[] = ['dawn', 'morning', 'midday', 'afternoon', 'sunset', 'dusk', 'night'];
const clearWeather = {
  cloudCover: 10,
  isRaining: false,
  isSnowing: false,
  isFoggy: false,
  isThunderstorm: false,
};

describe('cityWeatherState', () => {
  it('collapses weather in priority order', () => {
    expect(cityWeatherState(false, clearWeather)).toBe('unknown');
    expect(cityWeatherState(true, clearWeather)).toBe('clear');
    expect(cityWeatherState(true, { ...clearWeather, cloudCover: 80 })).toBe('overcast');
    expect(cityWeatherState(true, { ...clearWeather, isRaining: true })).toBe('rain');
    expect(cityWeatherState(true, { ...clearWeather, isSnowing: true, isRaining: true })).toBe(
      'snow',
    );
    expect(cityWeatherState(true, { ...clearWeather, isFoggy: true, isSnowing: true })).toBe('fog');
    expect(cityWeatherState(true, { ...clearWeather, isThunderstorm: true, isFoggy: true })).toBe(
      'storm',
    );
  });
});

describe('Edinburgh Castle colours (brief §11.2)', () => {
  it('uses the brief tokens by day in clear weather with a low index', () => {
    for (const t of ['dawn', 'morning', 'midday', 'afternoon', 'sunset'] as TimeOfDay[]) {
      const c = getEdinburghCastleColours({ timeOfDay: t, weather: 'clear', heroLit: false });
      expect(c.rock).toBe(EDINBURGH_CASTLE_TOKENS[t].rock);
      expect(c.walls).toBe(EDINBURGH_CASTLE_TOKENS[t].walls);
      expect(c.roofs).toBe(EDINBURGH_CASTLE_TOKENS[t].roofs);
    }
  });

  it('gives every time of day and weather a distinct, valid palette', () => {
    for (const t of TIMES) {
      for (const w of ['clear', 'overcast', 'rain', 'storm', 'fog', 'snow', 'unknown'] as const) {
        const c = getEdinburghCastleColours({ timeOfDay: t, weather: w, heroLit: false });
        for (const v of [c.rock, c.walls, c.roofs, c.rockShade])
          expect(v).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('fog mixes 70% toward the fog sky and hides the windows; snow adds caps; rain a sheen', () => {
    const fog = getEdinburghCastleColours({ timeOfDay: 'night', weather: 'fog', heroLit: true });
    expect(fog.litWindows).toBe(0);
    expect(fog.rim).toBeNull();
    expect(
      getEdinburghCastleColours({ timeOfDay: 'midday', weather: 'snow', heroLit: false }).snowCap,
    ).toBe(true);
    expect(
      getEdinburghCastleColours({ timeOfDay: 'midday', weather: 'rain', heroLit: false }).wetSheen,
    ).toBe(true);
    const mid = getEdinburghCastleColours({ timeOfDay: 'midday', weather: 'fog', heroLit: false });
    expect(mid.rock).toBe(mixHex(EDINBURGH_CASTLE_TOKENS.midday.rock, '#d9d9d9', 0.7));
  });

  it('keeps the fog roofline at least 1.15:1 against the fog sky', () => {
    for (const t of TIMES) {
      const c = getEdinburghCastleColours({ timeOfDay: t, weather: 'fog', heroLit: false });
      expect(contrastRatio(c.roofs, '#d9d9d9')).toBeGreaterThanOrEqual(1.15);
    }
  });

  it('hazes toward the mood haze at moderate and above, harder as the index rises', () => {
    const base = getEdinburghCastleColours({
      timeOfDay: 'midday',
      weather: 'clear',
      heroLit: false,
    });
    const mod = getEdinburghCastleColours({
      timeOfDay: 'midday',
      weather: 'clear',
      heroLit: false,
      nesoIndex: 'moderate',
    });
    const vh = getEdinburghCastleColours({
      timeOfDay: 'midday',
      weather: 'clear',
      heroLit: false,
      nesoIndex: 'very high',
    });
    expect(mod.rock).not.toBe(base.rock);
    expect(vh.rock).not.toBe(mod.rock);
  });

  it('lights 3 windows after dark, 5 for the very-clean hero, none by day', () => {
    expect(
      getEdinburghCastleColours({ timeOfDay: 'midday', weather: 'clear', heroLit: false })
        .litWindows,
    ).toBe(0);
    expect(
      getEdinburghCastleColours({ timeOfDay: 'night', weather: 'clear', heroLit: false })
        .litWindows,
    ).toBe(3);
    expect(
      getEdinburghCastleColours({ timeOfDay: 'night', weather: 'clear', heroLit: true }).litWindows,
    ).toBe(5);
  });
});

describe('getLandmarkLight (very-clean hero, PR-B1 decisions)', () => {
  it('warm sun rim by day, floodlit edge plus windows after dark, nothing in fog', () => {
    expect(getLandmarkLight({ timeOfDay: 'midday', weather: 'clear', heroLit: true })).toEqual({
      rim: { color: LANDMARK_RIM_SUN, opacity: 0.6 },
      heroWindows: false,
    });
    const night = getLandmarkLight({ timeOfDay: 'night', weather: 'clear', heroLit: true });
    expect(night.heroWindows).toBe(true);
    expect(night.rim).not.toBeNull();
    expect(getLandmarkLight({ timeOfDay: 'midday', weather: 'fog', heroLit: true }).rim).toBeNull();
  });

  it('is off when not the hero, except the sunset sun-side rim', () => {
    expect(
      getLandmarkLight({ timeOfDay: 'midday', weather: 'clear', heroLit: false }).rim,
    ).toBeNull();
    expect(
      getLandmarkLight({ timeOfDay: 'sunset', weather: 'clear', heroLit: false }).rim,
    ).not.toBeNull();
    expect(
      getLandmarkLight({ timeOfDay: 'sunset', weather: 'overcast', heroLit: false }).rim,
    ).toBeNull();
  });
});

describe('Design review of #190', () => {
  const colours = (
    timeOfDay: TimeOfDay,
    weather: Parameters<typeof getEdinburghCastleColours>[0]['weather'],
  ) => getEdinburghCastleColours({ timeOfDay, weather, nesoIndex: 'low', heroLit: false });
  const lightness = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return (Math.max(r!, g!, b!) + Math.min(r!, g!, b!)) / 2;
  };

  it('uses the darker sunset set (Design hexes, L -3 after pixel measurement)', () => {
    expect(EDINBURGH_CASTLE_TOKENS.sunset).toEqual({
      rock: darkenHex('#5a3f4f', 3),
      walls: darkenHex('#6b4a52', 3),
      roofs: darkenHex('#4a3442', 3),
    });
    expect(colours('sunset', 'clear').walls).toBe(EDINBURGH_CASTLE_TOKENS.sunset.walls);
  });

  it('clear dusk takes the night lit-stone set', () => {
    expect(colours('dusk', 'clear').walls).toBe(EDINBURGH_CASTLE_AFTER_DARK.night.walls);
    expect(colours('dusk', 'clear').rock).toBe(EDINBURGH_CASTLE_AFTER_DARK.night.rock);
  });

  it('darkens the castle under cloud by day, deepest in daytime snow; fog is exempt', () => {
    for (const t of ['morning', 'midday', 'afternoon'] as const) {
      const clear = lightness(colours(t, 'clear').walls);
      const overcast = lightness(colours(t, 'overcast').walls);
      const snow = lightness(colours(t, 'snow').walls);
      expect(clear - overcast).toBeGreaterThan(0.15);
      expect(snow).toBeLessThan(overcast);
      expect(lightness(colours(t, 'fog').walls)).toBeGreaterThan(clear);
    }
  });
});

describe('BH-117: castle in front of the cloud bank', () => {
  const colours = (
    timeOfDay: TimeOfDay,
    weather: Parameters<typeof getEdinburghCastleColours>[0]['weather'],
  ) => getEdinburghCastleColours({ timeOfDay, weather, nesoIndex: 'low', heroLit: false });
  const lift = (hex: string, t: number) => mixHex(hex, NIGHT_BANK_STONE, t);

  it('after dark under the bank the castle is the lit-stone set lifted toward pale stone', () => {
    const night = EDINBURGH_CASTLE_AFTER_DARK.night;
    for (const t of ['dusk', 'night'] as const) {
      for (const w of ['overcast', 'rain', 'storm'] as const) {
        expect(colours(t, w).walls).toBe(lift(night.walls, NIGHT_BANK_LIFT));
        expect(colours(t, w).rock).toBe(lift(night.rock, NIGHT_BANK_LIFT));
      }
      expect(colours(t, 'snow').walls).toBe(lift(night.walls, NIGHT_BANK_SNOW_LIFT));
      // Never darker than the clear-night lit stone.
      for (const w of ['overcast', 'rain', 'storm', 'snow'] as const) {
        expect(contrastRatio(colours(t, w).rock, '#000000')).toBeGreaterThan(
          contrastRatio(night.rock, '#000000'),
        );
      }
    }
  });

  it('daytime storm is a little darker than the storm treatment alone', () => {
    for (const t of ['morning', 'midday', 'afternoon'] as const) {
      const base = EDINBURGH_CASTLE_TOKENS[t].walls;
      const stormOnly = mixHex(darkenHex(base, 16), '#4f4370', 0.2);
      expect(colours(t, 'storm').walls).toBe(darkenHex(stormOnly, DAY_STORM_EXTRA_DARKEN_L));
    }
  });

  it('leaves clear, fog and daytime cloud unchanged', () => {
    expect(colours('night', 'clear').walls).toBe(EDINBURGH_CASTLE_AFTER_DARK.night.walls);
    expect(colours('dusk', 'fog').walls).toBe(
      mixHex(EDINBURGH_CASTLE_AFTER_DARK.dusk.walls, '#d9d9d9', 0.7),
    );
  });
});
