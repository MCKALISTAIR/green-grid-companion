/**
 * Design's error-state copy (artpass/errors/COPY.md). Plain is the base; the
 * Cheeky variant follows the tone setting. Delete, export, stale data,
 * postcode, session and splash are always Plain, whatever the setting.
 */
import type { CommentaryTone } from '@/lib/tone';
import { formatLondonTime, formatLondonTimeWithDay } from '@/lib/londonTime';

interface ToneCopy {
  plain: string;
  cheeky?: string | undefined;
}

/** Plain unless the user picked Cheeky and the state has a Cheeky line. */
export function toneBody(copy: ToneCopy, tone: CommentaryTone): string {
  return tone === 'cheeky' && copy.cheeky ? copy.cheeky : copy.plain;
}

export const SLOW_COPY = {
  title: 'Still waiting for NESO',
  body: {
    plain:
      "We've been waiting over 8 seconds. Your connection might be slow, or NESO might be busy.",
    cheeky: 'NESO is having a long think. Over 8 seconds so far.',
  },
  action: 'Try again',
} as const;

/**
 * State 12: Offline with nothing cached at all (full Home state). When cached
 * figures are on screen the in-hero pill from #137 says "Offline · figures
 * from HH:MM" instead, so this card never shows alongside it.
 */
export const OFFLINE_COPY = {
  body: {
    plain: 'Nothing saved yet.',
    cheeky: 'Nothing saved yet. The grid carries on without us.',
  },
  auto: "We'll refresh automatically when you're back online.",
  action: 'Try now',
  /** Hero title when there's no reading and the device is offline (BH-80). */
  heroOffline: 'Offline',
} as const;

export const lastKnownChip = (at: Date) => `Last known · ${formatLondonTime(at)}`;

/** State 5: Rank map with no regional figures. Follows the tone setting. */
export const RANK_EMPTY_COPY = {
  title: 'No regional figures right now',
  body: {
    plain: "NESO hasn't sent regional data yet. National figures are still on Home.",
    cheeky: 'The regions are being shy. National figures are still on Home.',
  },
  action: 'Retry',
} as const;

/** Always Plain. */
export const STALE_COPY = {
  title: 'This might be out of date',
  body: (at: Date) =>
    `We couldn't refresh, so this is the figure from ${formatLondonTime(at)}. Bear that in mind when planning.`,
  /** NESO's feed is down (5xx, timeout or an empty reply) and a saved reading is on screen. */
  outageTitle: 'Showing saved figures',
  outageBody: (at: Date, now: Date = new Date()) =>
    `NESO's live feed isn't responding, so this is the GB grid figure from ${formatLondonTimeWithDay(at, now)}. We'll update it when the feed is back.`,
  action: 'Retry',
} as const;

/**
 * NESO's feed is down and the hero shows GridSense's GB-wide estimate from
 * Elexon grid data. Always Plain. Never presented as a regional figure.
 */
export const GB_ESTIMATE_COPY = {
  badge: 'GB estimate',
  title: "NESO's live feed is down",
  body: (asOf: Date, regional: boolean) =>
    regional
      ? `This is a GB-wide estimate from Elexon grid data as of ${formatLondonTime(asOf)}, not your region's figure.`
      : `This is a GB-wide estimate from Elexon grid data as of ${formatLondonTime(asOf)}.`,
  /** Hero info dot and its aria-label. */
  info: (regional: boolean) =>
    regional
      ? "NESO's live feed is down, so this is a GB-wide estimate from Elexon grid data, not your region's figure."
      : "NESO's live feed is down, so this is a GB-wide estimate from Elexon grid data.",
  /** Hero (i) popover line. */
  popover: 'This is a GridSense estimate for Great Britain, worked out from Elexon grid data.',
  action: 'Check NESO again',
} as const;

/** Button label while a Retry is in flight. */
export const RETRYING_LABEL = 'Trying again…';

/** State 6: Planner forecast error; the picker and selection stay. */
export const PLANNER_ERROR_COPY = {
  title: "Couldn't load the forecast",
  body: (appliance: string, tone: CommentaryTone) =>
    tone === 'cheeky'
      ? `Your ${appliance} choice is saved. The forecast is dragging its feet.`
      : "Your choice is saved. We'll find the best time as soon as the forecast loads.",
  action: 'Retry',
} as const;

/** Only when our own API answers and NESO 5xx'd or timed out. */
export const OUTAGE_COPY = {
  /**
   * Hero title when there's no reading, the device is online and the Carbon
   * Intensity API request itself failed: timeout, network error or 5xx (BH-80).
   */
  heroTitle: "NESO isn't answering",
  /** Hero title for any other failure with no reading: parsing, postcode lookup, our bugs (BH-80). */
  heroUnavailable: 'No reading right now',
  title: 'GB grid data temporarily unavailable',
  body: {
    plain:
      "The National Energy System Operator (NESO) data feed isn't responding. It's on their side, not your phone.",
    cheeky: 'NESO has gone quiet. Not your phone, promise.',
  },
  action: 'Try again',
} as const;

/**
 * Northern Ireland, long version (Design call, BH-87): onboarding, the
 * outside-GB note, Help and the Demand popover. The short version, "Northern
 * Ireland is on the all-island grid", is OFF_GRID_HOME_COPY in statesCopy.
 */
export const NI_ALL_ISLAND_GRID =
  "Northern Ireland is on the all-island grid it shares with Ireland, which this data doesn't cover.";

/**
 * Hero title when there's no reading (Design call, BH-80): "Offline" when the
 * device is; "NESO isn't answering" only when the Carbon Intensity API request
 * itself failed (timeout, network error, 5xx); otherwise a neutral line.
 */
export function heroErrorTitle(isOffline: boolean, nesoRequestFailed: boolean): string {
  if (isOffline) return OFFLINE_COPY.heroOffline;
  return nesoRequestFailed ? OUTAGE_COPY.heroTitle : OUTAGE_COPY.heroUnavailable;
}

/** State 3: location outside GB (or a VPN). Follows the tone setting. */
export const OUTSIDE_COPY = {
  title: 'Outside Great Britain',
  body: {
    plain: "It looks like you're outside GB, or on a VPN. GridSense only covers the GB grid.",
    cheeky: "Bonjour? Looks like you're outside GB, or on a VPN. We only cover the GB grid.",
  },
  enterPostcode: 'Enter a GB postcode',
  useAverage: 'Use GB average',
  niNote: NI_ALL_ISLAND_GRID,
} as const;

/** State 4: unknown postcode (inline field error). Always Plain. */
export const POSTCODE_COPY = {
  notFound: (outward: string) => `We couldn't find ${outward}. Check it, or use the GB average.`,
  tryAgain: 'Try again',
  useAverage: 'Use GB average',
} as const;

/**
 * Octopus sync toasts (Design calls on #180, BH-91, final 23 Oct 2026). The same line in Plain and
 * Cheeky. Neither line promises an automatic retry: nothing retries a failed
 * in-app sync. Which line shows is decided in src/lib/octopusSyncOutcome.ts.
 */
export const OCTOPUS_SYNC_COPY = {
  /** Any sync failure that isn't about the user's Octopus key. */
  failed: {
    plain: "Couldn't get your Octopus usage just now. Try again in a bit.",
    cheeky: "Couldn't get your Octopus usage just now. Try again in a bit.",
  },
  /** The device is offline (navigator.onLine false) when the sync fails. Timeouts are not offline. */
  offline: {
    plain: "You're offline, so we couldn't get your Octopus usage.",
    cheeky: "You're offline, so we couldn't get your Octopus usage.",
  },
  /**
   * Octopus said 401/403 to the user's key, or the stored key is missing or
   * unreadable. No toast action: reconnect is a separate follow-up (BH-92).
   */
  credentials: {
    plain: 'Your Octopus link has expired. Disconnect it in Settings, then link it again.',
    cheeky: 'Your Octopus link has expired. Disconnect it in Settings, then link it again.',
  },
  /**
   * The separate calculate-footprint action (no UI caller today). Wording
   * unchanged from errorUtils; not part of Design's #180 ruling.
   */
  calculateFailed: {
    plain: "Couldn't work out your footprint. Please try again.",
  },
} as const;
