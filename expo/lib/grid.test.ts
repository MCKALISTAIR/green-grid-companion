import { expect, test } from "bun:test";

import {
  bestWindow,
  cleanestNowCopy,
  durationLabel,
  forecastHeading,
  forecastTapeLabel,
  isContinuous,
  nothingCleanerCopy,
  savingPercent,
  type Slot,
} from "./grid";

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

// Forecast-truth copy: name only the window the forecast in hand covers.
function windowSlots(start: Date, count: number): Slot[] {
  return Array.from({ length: count }, (_, i) => {
    const from = new Date(start.getTime() + i * 30 * 60 * 1000);
    return {
      from: from.toISOString(),
      to: new Date(from.getTime() + 30 * 60 * 1000).toISOString(),
      intensity: 50,
      band: "low",
    };
  });
}

const evening = new Date(2026, 11, 31, 18, 0);
const eveningNow = new Date(2026, 11, 31, 18, 10).getTime();

test("Plan keeps 'the next two days' when the forecast covers 48 hours", () => {
  expect(nothingCleanerCopy(windowSlots(evening, 96), eveningNow)).toBe("Nothing cleaner is forecast in the next two days.");
});

test("Plan names the forecast end when a regional forecast stops early", () => {
  // 18:00 to 23:30: 11 half hours.
  expect(nothingCleanerCopy(windowSlots(evening, 11), eveningNow)).toBe("Nothing cleaner is forecast until 23:30.");
});

test("Plan names the day when a short forecast ends after midnight", () => {
  // 18:00 to 02:00 tomorrow: 16 half hours.
  expect(nothingCleanerCopy(windowSlots(evening, 16), eveningNow)).toBe("Nothing cleaner is forecast until tomorrow 02:00.");
});

test("Plan with no forecast slots keeps the existing sentence", () => {
  expect(nothingCleanerCopy([], eveningNow)).toBe("Nothing cleaner is forecast in the next two days.");
});

test("Now keeps 'the next 24' when the forecast covers 24 hours", () => {
  expect(cleanestNowCopy(windowSlots(evening, 48), eveningNow)).toBe("This is the cleanest hour of the next 24.");
  expect(forecastHeading(windowSlots(evening, 48), eveningNow)).toBe("Next 24 hours");
  expect(forecastTapeLabel(windowSlots(evening, 48), eveningNow)).toBe("Forecast for the next 24 hours.");
  expect(forecastTapeLabel(windowSlots(evening, 48), eveningNow, "North Scotland")).toBe(
    "Forecast for North Scotland over the next 24 hours.",
  );
});

test("Now names the forecast end when the forecast stops before 24 hours", () => {
  const short = windowSlots(evening, 11);
  expect(cleanestNowCopy(short, eveningNow)).toBe("This is the cleanest hour until 23:30.");
  expect(forecastHeading(short, eveningNow)).toBe("Forecast until 23:30");
  expect(forecastTapeLabel(short, eveningNow)).toBe("Forecast until 23:30.");
  expect(forecastTapeLabel(short, eveningNow, "North Scotland")).toBe("Forecast for North Scotland until 23:30.");
});

test("a forecast of 24 hours but under 48 is full for Now and short for Plan", () => {
  const day = windowSlots(evening, 48);
  expect(cleanestNowCopy(day, eveningNow)).toBe("This is the cleanest hour of the next 24.");
  expect(nothingCleanerCopy(day, eveningNow)).toBe("Nothing cleaner is forecast until tomorrow 18:00.");
});
