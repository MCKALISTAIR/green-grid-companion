import { expect, test } from "bun:test";

import {
  CONNECTION_COPY,
  decodeSaved,
  ESTIMATE_COPY,
  isGbEstimate,
  encodeSaved,
  failureKind,
  hasReading,
  hasRegions,
  hasSlots,
  SAVED_COPY,
  savedNoticeBody,
  savedWhen,
  UNAVAILABLE_COPY,
} from "./gridStatus";

// NESO outage, Dec 2026: our grid endpoints answer 502 when NESO sends a 500 or an empty {}.
class FakeApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
  }
}

test("a 5xx from our server is NESO's feed being down", () => {
  expect(failureKind(new FakeApiError(502))).toBe("outage");
  expect(failureKind(new FakeApiError(500))).toBe("outage");
  expect(failureKind(new FakeApiError(503))).toBe("outage");
});

test("no answer at all is the connection; anything else is neither", () => {
  expect(failureKind(new TypeError("Network request failed"))).toBe("connection");
  expect(failureKind(new FakeApiError(400))).toBe("other");
  expect(failureKind(new Error("boom"))).toBe("other");
  expect(failureKind(undefined)).toBe("other");
});

test("the unavailable copy says GB, names NESO and never says UK", () => {
  expect(UNAVAILABLE_COPY.title).toBe("GB grid data temporarily unavailable");
  expect(UNAVAILABLE_COPY.body).toContain("NESO");
  const all = [UNAVAILABLE_COPY.title, UNAVAILABLE_COPY.body, SAVED_COPY.title, SAVED_COPY.outage, SAVED_COPY.other, CONNECTION_COPY.body].join(" ");
  expect(all).not.toMatch(/\bUK\b/);
  expect(all).not.toContain("\u2014");
});

test("saved figures say when they arrived", () => {
  const now = new Date(2026, 11, 20, 18, 10).getTime();
  expect(savedWhen(new Date(2026, 11, 20, 14, 2).getTime(), now)).toBe("today at 14:02");
  expect(savedWhen(new Date(2026, 11, 19, 23, 30).getTime(), now)).toBe("yesterday at 23:30");
  expect(savedWhen(new Date(2026, 11, 14, 9, 0).getTime(), now)).toMatch(/^on .+ at 09:00$/);
  expect(savedNoticeBody("outage", new Date(2026, 11, 20, 14, 2).getTime(), now)).toBe(
    "NESO's live feed isn't responding, so these are the last figures we got. Updated today at 14:02.",
  );
  expect(savedNoticeBody("connection", undefined, now)).toBe(SAVED_COPY.other);
});

test("the saved hero line gives the reading's half hour", () => {
  const from = new Date(2026, 11, 20, 14, 0).toISOString();
  const to = new Date(2026, 11, 20, 14, 30).toISOString();
  expect(SAVED_COPY.hero(from, to)).toBe("Saved reading, 14:00 to 14:30");
});

test("saved entries round-trip with their time, and older bare entries still load", () => {
  const data = { slots: [{ from: "a" }] };
  expect(decodeSaved(encodeSaved(data, 1234))).toEqual({ data, at: 1234 });
  expect(decodeSaved(JSON.stringify(data))).toEqual({ data, at: undefined });
  expect(decodeSaved(null)).toBeUndefined();
  expect(decodeSaved("{not json")).toBeUndefined();
});

test("an empty forecast, region list or reading is never usable, so it never replaces saved figures", () => {
  expect(hasSlots({ slots: [] })).toBe(false);
  expect(hasSlots({} as { slots: unknown[] })).toBe(false);
  expect(hasSlots({ slots: [1] })).toBe(true);
  expect(hasRegions({ regions: [] })).toBe(false);
  expect(hasRegions({ regions: [1] })).toBe(true);
  expect(hasReading({} as { intensity: unknown; from: unknown })).toBe(false);
  expect(hasReading({ intensity: 120, from: "2026-12-20T14:00:00Z" })).toBe(true);
});

// NESO down: the server may send a GB-wide Elexon estimate. It is labelled and never saved.
test("isGbEstimate spots the estimate flag and nothing else", () => {
  expect(isGbEstimate({ intensity: 196, from: "2026-12-20T19:30:00Z", estimate: { source: "elexon", asOf: "2026-12-20T19:35:00Z" } })).toBe(true);
  expect(isGbEstimate({ intensity: 120, from: "2026-12-20T19:30:00Z" })).toBe(false);
  expect(isGbEstimate(undefined)).toBe(false);
  expect(isGbEstimate({ estimate: {} })).toBe(false);
});

test("estimate copy: GB-wide, timed, regional disclaimer, BMRS credit, no UK and no em dashes", () => {
  const asOf = new Date(2026, 11, 20, 19, 35).toISOString();
  expect(ESTIMATE_COPY.badge).toBe("GB estimate");
  expect(ESTIMATE_COPY.body(asOf, false)).toBe("This is a GB-wide estimate from Elexon grid data as of 19:35.");
  expect(ESTIMATE_COPY.body(asOf, true)).toBe("This is a GB-wide estimate from Elexon grid data as of 19:35, not your region's figure.");
  expect(ESTIMATE_COPY.hero(asOf)).toBe("GB estimate as of 19:35");
  expect(ESTIMATE_COPY.attribution(2026)).toBe(
    "Contains BMRS data © Elexon Limited copyright and database right 2026. Supported by National Energy SO Open Data.",
  );
  const all = [ESTIMATE_COPY.title, ESTIMATE_COPY.action, ESTIMATE_COPY.body(asOf, true), ESTIMATE_COPY.attribution(2026)].join(" ");
  expect(all).not.toMatch(/\bUK\b/);
  expect(all).not.toContain("\u2014");
});
