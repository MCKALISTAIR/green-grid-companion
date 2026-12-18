import { expect, test } from "bun:test";

import { bestWindow, durationLabel, isContinuous, savingPercent, type Slot } from "./grid";

const T0 = Date.parse("2026-12-18T12:00:00.000Z");
const slot = (i: number, intensity: number): Slot => ({
  from: new Date(T0 + i * 1800000).toISOString(),
  to: new Date(T0 + (i + 1) * 1800000).toISOString(),
  intensity,
  band: "low",
});

test("the cleanest window is the lowest average run, earliest on a tie", () => {
  const slots = [100, 80, 20, 40, 20, 40, 90].map((v, i) => slot(i, v));
  const w = bestWindow(slots, 2);
  expect(w?.startIndex).toBe(2);
  expect(w?.average).toBe(30);
  expect(w?.end).toBe(slots[3]?.to);
});

test("a gap in the forecast cannot be part of a window", () => {
  const slots = [slot(0, 50), slot(1, 10), slot(3, 10), slot(4, 60)];
  expect(isContinuous(slots, 1, 2)).toBe(false);
  expect(bestWindow(slots, 2)?.startIndex).toBe(0);
});

test("saving is never negative and is zero without a reading for now", () => {
  expect(savingPercent(100, 40)).toBe(60);
  expect(savingPercent(40, 100)).toBe(0);
  expect(savingPercent(null, 40)).toBe(0);
});

test("durations read in hours", () => {
  expect(durationLabel(3)).toBe("1½ hours");
  expect(durationLabel(2)).toBe("1 hour");
  expect(durationLabel(14)).toBe("7 hours");
});
