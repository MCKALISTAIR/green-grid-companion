import { expect, test } from "bun:test";

import { LEGACY_PREFIX, readLegacy, readOldPushToken } from "./legacy";

/** The phone's preferences as 1.6.0 left them: every value a string, every key under the Capacitor prefix. */
function phone(values: Record<string, unknown>) {
  const stored = new Map(Object.entries(values).map(([k, v]) => [LEGACY_PREFIX + k, typeof v === "string" ? v : JSON.stringify(v)]));
  return (key: string) => stored.get(key);
}

test("a fresh install with nothing from 1.6.0 brings nothing across", () => {
  expect(readLegacy(() => undefined)).toBeNull();
  expect(readLegacy(phone({ "gridgreen-notification-prefs": { lowIntensityEnabled: false, dailyForecastEnabled: false } }))).toBeNull();
});

test("saved places come across as outward codes, the one on show last, repeats once", () => {
  const legacy = readLegacy(
    phone({
      "gridgreen-postcode": "LS1 4AP",
      "gridgreen-saved-locations": [
        { id: "a", name: "Home", postcode: "LS1 4AP", createdAt: 1 },
        { id: "b", name: "Work", postcode: "sw1a 1aa", createdAt: 2 },
        { id: "c", name: "Belfast", postcode: "BT1 1AA", createdAt: 3 },
      ],
    }),
  );
  expect(legacy?.postcodes).toEqual(["SW1A", "LS1"]);
  expect(legacy?.national).toBe(false);
});

test("the Great Britain average on show is kept, alongside the saved places", () => {
  const legacy = readLegacy(phone({ "gridgreen-postcode": "GB", "gridgreen-saved-locations": [{ postcode: "EH1 1YZ" }] }));
  expect(legacy).toEqual({ postcodes: ["EH1"], national: true, cleanAlerts: false, alertBelow: null, highWarnings: false, warnAbove: null, outlookAt: null });
});

test("alerts that were on come across with their level and time; levels outside this app's range are kept in it", () => {
  const legacy = readLegacy(
    phone({
      "gridgreen-postcode": "M1",
      "gridgreen-notification-prefs": { lowIntensityEnabled: true, lowIntensityThreshold: 140, dailyForecastEnabled: true, dailyForecastTime: "07:30" },
    }),
  );
  expect(legacy).toEqual({ postcodes: ["M1"], national: false, cleanAlerts: true, alertBelow: 100, highWarnings: false, warnAbove: null, outlookAt: "07:30" });
});

test("alerts that were off, or settings that don't parse, bring no alert settings across", () => {
  const off = readLegacy(
    phone({ "gridgreen-postcode": "M1", "gridgreen-notification-prefs": { lowIntensityEnabled: false, lowIntensityThreshold: 60, dailyForecastTime: "09:00" } }),
  );
  expect(off).toEqual({ postcodes: ["M1"], national: false, cleanAlerts: false, alertBelow: null, highWarnings: false, warnAbove: null, outlookAt: null });
  const broken = readLegacy(phone({ "gridgreen-postcode": "M1", "gridgreen-saved-locations": "{not json", "gridgreen-notification-prefs": "[]" }));
  expect(broken).toEqual({ postcodes: ["M1"], national: false, cleanAlerts: false, alertBelow: null, highWarnings: false, warnAbove: null, outlookAt: null });
});

test("high-carbon warnings that were on come across with their level, kept in this app's range", () => {
  const warn = (highIntensityThreshold: unknown) =>
    readLegacy(phone({ "gridgreen-notification-prefs": { highIntensityEnabled: true, highIntensityThreshold } }));
  expect(warn(250)).toEqual({ postcodes: [], national: false, cleanAlerts: false, alertBelow: null, highWarnings: true, warnAbove: 250, outlookAt: null });
  expect(warn(450)?.warnAbove).toBe(400);
  expect(warn(30)?.warnAbove).toBe(50);
  expect(warn("high")?.warnAbove).toBeNull();
  expect(readLegacy(phone({ "gridgreen-notification-prefs": { highIntensityEnabled: false, highIntensityThreshold: 250 } }))).toBeNull();
});

// A made-up token of the right shape; never a real device's.
const TOKEN = "ab".repeat(32);

test("the push token 1.6.0 gave the server for its daily outlook is found", () => {
  const confirmation = { deviceToken: TOKEN, time: "07:00", postcode: "LS1", confirmedAt: "2026-11-01T07:00:00.000Z" };
  expect(readOldPushToken(phone({ "gridsense-daily-outlook-server": confirmation }))).toBe(TOKEN);
});

test("no token when the server never agreed, or what was kept is not a token", () => {
  expect(readOldPushToken(() => undefined)).toBeNull();
  expect(readOldPushToken(phone({ "gridsense-daily-outlook-server": "not json" }))).toBeNull();
  expect(readOldPushToken(phone({ "gridsense-daily-outlook-server": { deviceToken: "short", time: "07:00" } }))).toBeNull();
  expect(readOldPushToken(phone({ "gridsense-daily-outlook-server": { deviceToken: 42 } }))).toBeNull();
});
