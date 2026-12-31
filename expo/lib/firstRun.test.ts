import { expect, test } from "bun:test";

import { settingsFirstRunPending, settingsFirstRunRedirect } from "./firstRun";

test("settings waits until saved data is ready", () => {
  expect(settingsFirstRunPending(false)).toBe(true);
  expect(settingsFirstRunRedirect(false, false)).toBe(null);
});

test("settings sends a first launch to welcome", () => {
  expect(settingsFirstRunPending(true)).toBe(false);
  expect(settingsFirstRunRedirect(true, false)).toBe("/welcome");
});

test("settings stays put once welcome is done", () => {
  expect(settingsFirstRunRedirect(true, true)).toBe(null);
});
