// What a failed grid load means, and how saved figures are labelled. Pure, so bun can test it.
import { clock } from "./grid";

/** outage: our server answered 5xx because NESO's feed failed. connection: the request never got an answer. */
export type FailureKind = "outage" | "connection" | "other";

/** Our grid endpoints answer 502 when NESO sends a 5xx, times out or sends an empty `{}`. */
export function failureKind(error: unknown): FailureKind {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: unknown }).status;
    if (typeof status === "number") return status >= 500 ? "outage" : "other";
  }
  // fetch rejects with a TypeError when there is no answer at all.
  if (error instanceof TypeError) return "connection";
  return "other";
}

/** User-facing copy for the grid failure states. Says GB for the grid, never UK. */
export const UNAVAILABLE_COPY = {
  title: "GB grid data temporarily unavailable",
  body: "NESO's live carbon intensity feed isn't responding right now. It's on their side, not your phone. Try again in a few minutes.",
  action: "Try again",
  busy: "Trying again…",
} as const;

export const CONNECTION_COPY = {
  title: (what: string) => `Couldn't load ${what}.`,
  body: "Check your connection and try again.",
} as const;

export const SAVED_COPY = {
  title: "Showing saved figures",
  outage: "NESO's live feed isn't responding, so these are the last figures we got.",
  other: "We couldn't refresh, so these are the last figures we got.",
  updated: (when: string) => `Updated ${when}.`,
  /** Hero line under a saved reading. */
  hero: (from: string, to: string) => `Saved reading, ${clock(from)} to ${clock(to)}`,
} as const;

/** "today at 14:02", "yesterday at 23:30" or "on Monday at 09:00", in the phone's time zone. */
export function savedWhen(atMs: number, nowMs: number): string {
  const d = new Date(atMs);
  const today = new Date(nowMs);
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(today) - midnight(d)) / (24 * 60 * 60 * 1000));
  const time = clock(d.toISOString());
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `yesterday at ${time}`;
  return `on ${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })} at ${time}`;
}

/** The saved-figures line for a failed refresh. */
export function savedNoticeBody(kind: FailureKind | null, atMs: number | undefined, nowMs: number): string {
  const lead = kind === "outage" ? SAVED_COPY.outage : SAVED_COPY.other;
  return atMs === undefined || !Number.isFinite(atMs) ? lead : `${lead} ${SAVED_COPY.updated(savedWhen(atMs, nowMs))}`;
}

/**
 * While NESO is down the server may send GridSense's GB-wide estimate from
 * Elexon grid data. Says GB, never UK, and never presents it as a region's figure.
 */
export const ESTIMATE_COPY = {
  badge: "GB estimate",
  title: "NESO's live feed is down",
  body: (asOf: string, regional: boolean) =>
    regional
      ? `This is a GB-wide estimate from Elexon grid data as of ${clock(asOf)}, not your region's figure.`
      : `This is a GB-wide estimate from Elexon grid data as of ${clock(asOf)}.`,
  attribution: (year: number) =>
    `Contains BMRS data © Elexon Limited copyright and database right ${year}. Supported by National Energy SO Open Data.`,
  /** Hero line under the estimate. */
  hero: (asOf: string) => `GB estimate as of ${clock(asOf)}`,
  action: "Check NESO again",
} as const;

/** True when a reading is the GB-wide Elexon estimate rather than a NESO figure. */
export function isGbEstimate(value: unknown): value is { estimate: { source: string; asOf: string } } {
  const estimate = (value as { estimate?: { asOf?: unknown } } | null | undefined)?.estimate;
  return !!estimate && typeof estimate.asOf === "string";
}

/** What useGridData keeps on the phone: the data and when it arrived. */
export interface SavedEntry<T> {
  data: T;
  at: number | undefined;
}

const CACHE_VERSION = 1;

export function encodeSaved<T>(data: T, at: number): string {
  return JSON.stringify({ v: CACHE_VERSION, at, data });
}

/** Reads a saved entry; builds before this stored the bare data, with no time. */
export function decodeSaved<T>(raw: string | null): SavedEntry<T> | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && (parsed as { v?: unknown }).v === CACHE_VERSION && "data" in parsed) {
      const entry = parsed as { at?: unknown; data: T };
      return { data: entry.data, at: typeof entry.at === "number" ? entry.at : undefined };
    }
    return parsed === null || parsed === undefined ? undefined : { data: parsed as T, at: undefined };
  } catch {
    return undefined;
  }
}

/** Data the screens can show. An empty forecast or region list is never saved over good figures. */
export function hasSlots(value: { slots: readonly unknown[] }): boolean {
  return Array.isArray(value?.slots) && value.slots.length > 0;
}

export function hasRegions(value: { regions: readonly unknown[] }): boolean {
  return Array.isArray(value?.regions) && value.regions.length > 0;
}

export function hasReading(value: { intensity: unknown; from: unknown }): boolean {
  return !!value && Number.isFinite(value.intensity) && typeof value.from === "string";
}
