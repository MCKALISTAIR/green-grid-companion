import { expect, test } from "bun:test";

import { bestWindow, cleanAlerts, cleanestHourAhead, dailyOutlooks, deadlineAfter, highWarnings, planChoice, type Slot } from "./grid";
import { positionProblem } from "./postcode";

/** Half-hour slots from a local start time, one per intensity; 100 and under count as low carbon. */
function slotsFrom(start: Date, intensities: number[]): Slot[] {
  return intensities.map((intensity, i) => {
    const from = new Date(start.getTime() + i * 30 * 60 * 1000);
    const to = new Date(from.getTime() + 30 * 60 * 1000);
    return { from: from.toISOString(), to: to.toISOString(), intensity, band: intensity <= 100 ? "low" : "high" };
  });
}

test("a finish-by time rules out a cleaner run that ends too late", () => {
  const start = new Date(2026, 11, 22, 20, 0);
  // 20:00-22:00 at 200, then 22:00-00:00 at 50.
  const slots = slotsFrom(start, [200, 200, 200, 200, 50, 50, 50, 50]);
  expect(bestWindow(slots, 2)?.startIndex).toBe(4);
  const by2200 = new Date(2026, 11, 22, 22, 0).getTime();
  const limited = bestWindow(slots, 2, by2200);
  expect(limited?.startIndex).toBe(0);
  expect(Date.parse(limited?.end ?? "")).toBeLessThanOrEqual(by2200);
});

test("no run is offered when none can finish in time", () => {
  const slots = slotsFrom(new Date(2026, 11, 22, 20, 0), [200, 200, 200, 200]);
  expect(bestWindow(slots, 4, new Date(2026, 11, 22, 21, 0).getTime())).toBeNull();
});

test("the finish-by time is the next one that leaves room for the run", () => {
  const now = new Date(2026, 11, 22, 21, 10).getTime();
  // 07:00 tomorrow has room for a two-hour run.
  expect(deadlineAfter(now, "07:00", 4)).toBe(new Date(2026, 11, 23, 7, 0).getTime());
  // 22:00 tonight has not: a two-hour run started now ends at 23:10.
  expect(deadlineAfter(now, "22:00", 4)).toBe(new Date(2026, 11, 23, 22, 0).getTime());
  // 23:30 tonight has.
  expect(deadlineAfter(now, "23:30", 4)).toBe(new Date(2026, 11, 22, 23, 30).getTime());
});

test("a custom run keeps its own length, between 30 minutes and 12 hours", () => {
  expect(planChoice("custom", 5)).toEqual({ id: "custom", name: "Custom run", halfHours: 5 });
  expect(planChoice("custom", 99).halfHours).toBe(24);
  expect(planChoice("custom", 0).halfHours).toBe(1);
  expect(planChoice("dishwasher", 5).halfHours).toBe(4);
});

test("the cleanest hour ahead is two back-to-back half hours", () => {
  const slots = slotsFrom(new Date(2026, 11, 22, 12, 0), [200, 150, 90, 80, 150]);
  const hour = cleanestHourAhead(slots);
  expect(hour?.startIndex).toBe(2);
  expect(hour?.average).toBe(85);
});

test("a clean alert comes at the start of the next low-carbon spell, not for one already under way", () => {
  const start = new Date(2026, 11, 22, 9, 0);
  // Clean now until 10:00, dirty until 13:00, clean 13:00-15:00.
  const slots = slotsFrom(start, [80, 80, 200, 200, 200, 200, 200, 200, 80, 80, 80, 80]);
  const alerts = cleanAlerts(slots, start.getTime() + 60_000);
  expect(alerts).toEqual([{ at: new Date(2026, 11, 22, 13, 0).toISOString(), until: new Date(2026, 11, 22, 15, 0).toISOString() }]);
});

test("a spell that starts at night is announced at 07:00, only if an hour of it is left", () => {
  const start = new Date(2026, 11, 22, 23, 0);
  // Clean 02:00-09:00.
  const long = slotsFrom(start, [...Array(6).fill(200), ...Array(14).fill(80), 200]);
  expect(cleanAlerts(long, start.getTime())).toEqual([
    { at: new Date(2026, 11, 23, 7, 0).toISOString(), until: new Date(2026, 11, 23, 9, 0).toISOString() },
  ]);
  // Clean 02:00-07:30: over too soon after 07:00 to be worth a notification.
  const short = slotsFrom(start, [...Array(6).fill(200), ...Array(11).fill(80), 200]);
  expect(cleanAlerts(short, start.getTime())).toEqual([]);
});

test("at most one clean alert a day, and none for a spell under an hour", () => {
  const start = new Date(2026, 11, 22, 8, 0);
  // 09:00-10:00 clean, 11:00-12:00 clean, 13:00-13:30 clean.
  const slots = slotsFrom(start, [200, 200, 80, 80, 200, 200, 80, 80, 200, 200, 80, 200]);
  const alerts = cleanAlerts(slots, start.getTime());
  expect(alerts.map((a) => a.at)).toEqual([new Date(2026, 11, 22, 9, 0).toISOString()]);
  const brief = slotsFrom(start, [200, 200, 80, 200]);
  expect(cleanAlerts(brief, start.getTime())).toEqual([]);
});

test("with an alert level, a spell is the run under that many grams, whatever its band", () => {
  // From 08:00: an hour at 120 g (high band here), two hours at 60 g, then two at 90 g (both low band).
  const now = new Date(2026, 11, 22, 7, 30).getTime();
  const slots = slotsFrom(new Date(2026, 11, 22, 8, 0), [120, 120, 60, 60, 60, 60, 90, 90, 90, 90]);
  // The band test counts 60 and 90 alike, so the spell starts at 09:00 and runs to 13:00.
  expect(cleanAlerts(slots, now)).toEqual([{ at: new Date(2026, 11, 22, 9, 0).toISOString(), until: new Date(2026, 11, 22, 13, 0).toISOString() }]);
  // Under 80 g, only the 60 g run counts: 09:00 to 11:00.
  expect(cleanAlerts(slots, now, 80)).toEqual([{ at: new Date(2026, 11, 22, 9, 0).toISOString(), until: new Date(2026, 11, 22, 11, 0).toISOString() }]);
  // Under 50 g, nothing qualifies.
  expect(cleanAlerts(slots, now, 50)).toEqual([]);
});

test("a high-carbon warning comes at the start of the next high spell, not for one already under way", () => {
  const start = new Date(2026, 11, 22, 9, 0);
  // High now until 10:00, low until 12:00, high 12:00-14:00.
  const slots = slotsFrom(start, [200, 200, 80, 80, 80, 80, 200, 200, 200, 200, 80]);
  expect(highWarnings(slots, start.getTime() + 60_000)).toEqual([
    { at: new Date(2026, 11, 22, 12, 0).toISOString(), until: new Date(2026, 11, 22, 14, 0).toISOString() },
  ]);
});

test("with a warning level, a spell is the run over that many grams, whatever its band", () => {
  // From 08:00: an hour at 150 g, an hour at 260 g, an hour at 300 g, then an hour at 150 g; all high band here.
  const now = new Date(2026, 11, 22, 7, 30).getTime();
  const slots = slotsFrom(new Date(2026, 11, 22, 8, 0), [150, 150, 260, 260, 300, 300, 150, 150]);
  // The band test counts all of it: 08:00 to 12:00.
  expect(highWarnings(slots, now)).toEqual([{ at: new Date(2026, 11, 22, 8, 0).toISOString(), until: new Date(2026, 11, 22, 12, 0).toISOString() }]);
  // Over 250 g: 09:00 to 11:00.
  expect(highWarnings(slots, now, 250)).toEqual([{ at: new Date(2026, 11, 22, 9, 0).toISOString(), until: new Date(2026, 11, 22, 11, 0).toISOString() }]);
  // Over 300 g: nothing, since 300 is not over it.
  expect(highWarnings(slots, now, 300)).toEqual([]);
});

test("the daily outlook names the cleanest hour of each day the forecast covers to midnight", () => {
  const now = new Date(2026, 11, 22, 20, 0).getTime();
  // 20:00 on the 22nd to midnight on the 23rd: 56 half hours, cleanest at 13:00 on the 23rd.
  const intensities = Array.from({ length: 56 }, (_, i) => (i === 34 || i === 35 ? 40 : 200));
  const slots = slotsFrom(new Date(2026, 11, 22, 20, 0), intensities);
  const outlooks = dailyOutlooks(slots, now, "08:00");
  // 08:00 on the 22nd has passed; the 23rd is covered to midnight; the 24th isn't covered at all.
  expect(outlooks).toEqual([
    {
      at: new Date(2026, 11, 23, 8, 0).toISOString(),
      start: new Date(2026, 11, 23, 13, 0).toISOString(),
      end: new Date(2026, 11, 23, 14, 0).toISOString(),
      band: "low",
    },
  ]);
});

test("no outlook for a day the forecast stops short of, or has a gap in", () => {
  const now = new Date(2026, 11, 22, 20, 0).getTime();
  // Ends at 23:00 on the 23rd: an hour short of midnight.
  const short = slotsFrom(new Date(2026, 11, 22, 20, 0), Array.from({ length: 54 }, () => 200));
  expect(dailyOutlooks(short, now, "08:00")).toEqual([]);
  // Covers to midnight, but 12:00 to 12:30 on the 23rd is missing.
  const full = slotsFrom(new Date(2026, 11, 22, 20, 0), Array.from({ length: 56 }, () => 200));
  const gappy = full.filter((s) => s.from !== new Date(2026, 11, 23, 12, 0).toISOString());
  expect(dailyOutlooks(gappy, now, "08:00")).toEqual([]);
});

test("an outlook at a time between slots starts from the slot under way", () => {
  const now = new Date(2026, 11, 23, 6, 0).getTime();
  // 06:00 to midnight on the 23rd; the 08:00-08:30 slot is the cleanest, but 08:15 is already into it.
  const intensities = Array.from({ length: 36 }, (_, i) => (i === 4 ? 10 : i === 5 || i === 6 ? 50 : 200));
  const slots = slotsFrom(new Date(2026, 11, 23, 6, 0), intensities);
  const [today] = dailyOutlooks(slots, now, "08:15");
  expect(today?.at).toBe(new Date(2026, 11, 23, 8, 15).toISOString());
  expect(today?.start).toBe(new Date(2026, 11, 23, 8, 0).toISOString());
});

test("a position outside Great Britain is said plainly", () => {
  expect(positionProblem({ status: 404 })).toContain("outside Great Britain");
  expect(positionProblem(new TypeError("Network request failed"))).toContain("Check your connection");
});

test("a weekday keeps its capital mid-sentence; today and tomorrow do not", async () => {
  const { dayInSentence } = await import("./grid");
  const now = new Date(2026, 11, 23, 21, 0).getTime(); // a Wednesday
  expect(dayInSentence(new Date(2026, 11, 23, 23, 0).toISOString(), now)).toBe("today");
  expect(dayInSentence(new Date(2026, 11, 24, 7, 0).toISOString(), now)).toBe("tomorrow");
  expect(dayInSentence(new Date(2026, 11, 25, 20, 0).toISOString(), now)).toBe("Friday");
});
