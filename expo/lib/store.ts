// What this phone remembers: the area it shows, the places saved, what is being planned, reminders and alerts.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { Band } from "./grid";

export interface Area {
  regionId: number;
  regionName: string;
  postcode: string | null;
}

export interface Reminder {
  /** One reminder per thing planned: the appliance id, or "custom". */
  id: string;
  /** ISO start of the window. */
  at: string;
  applianceName: string;
}

/** A clean-power alert worked out from the forecast for `regionId`. */
export interface PlannedAlert {
  regionId: number;
  regionName: string;
  at: string;
  until: string;
}

/** A high-carbon warning worked out from the forecast for `regionId`: over `above` grams, or when null, the high bands. */
export interface PlannedWarning {
  regionId: number;
  regionName: string;
  at: string;
  until: string;
  above: number | null;
}

/** A daily outlook worked out from the forecast for `regionId`: sent at `at`, naming the day's cleanest hour. */
export interface PlannedOutlook {
  regionId: number;
  regionName: string;
  at: string;
  start: string;
  end: string;
  band: Band;
}

interface Saved {
  area: Area;
  /** Saved places, oldest first. The Great Britain average is always on offer and never stored here. */
  places: Area[];
  /** An appliance id, or "custom". */
  appliance: string;
  customHalfHours: number;
  /** "07:00" when the run must be over by then, else null. */
  finishBy: string | null;
  reminders: Reminder[];
  cleanAlerts: boolean;
  /** Alert for spells under this many gCO₂/kWh; null alerts on the low and very low bands. */
  alertBelow: number | null;
  alertPlan: PlannedAlert[];
  highCarbonWarnings: boolean;
  /** Warn of spells over this many gCO₂/kWh; null warns on the high and very high bands. */
  warnAbove: number | null;
  warningPlan: PlannedWarning[];
  /** "08:00" when the daily outlook is on, else null. */
  outlookAt: string | null;
  outlookPlan: PlannedOutlook[];
  /** The first-launch area question has been answered. */
  welcomed: boolean;
  /** Nothing is left of 1.6.0's server daily outlook: the website has removed it, or there never was one. */
  oldPushStopped: boolean;
}

export const GB_AREA: Area = { regionId: 0, regionName: "Great Britain", postcode: null };
export const MAX_PLACES = 8;

const KEY = "gridsense.saved.v1";
let saved: Saved = {
  area: GB_AREA,
  places: [],
  appliance: "washing",
  customHalfHours: 4,
  finishBy: null,
  reminders: [],
  cleanAlerts: false,
  alertBelow: null,
  alertPlan: [],
  highCarbonWarnings: false,
  warnAbove: null,
  warningPlan: [],
  outlookAt: null,
  outlookPlan: [],
  welcomed: false,
  oldPushStopped: false,
};
let ready = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export const sameArea = (a: Area, b: Area) => a.regionId === b.regionId && a.postcode === b.postcode;

/** Brings what an earlier version saved up to today's shape. */
export function migrate(raw: Record<string, unknown>, base: Saved): Saved {
  const next = { ...base, ...raw } as Saved & { reminder?: Omit<Reminder, "id"> | null };
  // Before saved places: the one area is the first place. Before the welcome screen: anyone with saved data has passed it.
  if (!Array.isArray(raw.places)) next.places = next.area.regionId === 0 ? [] : [next.area];
  if (raw.welcomed === undefined) next.welcomed = true;
  // Before several reminders there was one, with no id.
  if (!Array.isArray(raw.reminders)) next.reminders = next.reminder ? [{ ...next.reminder, id: "legacy" }] : [];
  delete next.reminder;
  return next;
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) saved = migrate(JSON.parse(raw) as Record<string, unknown>, saved);
  })
  .catch(() => {})
  .finally(() => {
    ready = true;
    emit();
  });

function update(patch: Partial<Saved>) {
  saved = { ...saved, ...patch };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSaved(): Saved {
  return useSyncExternalStore(
    subscribe,
    () => saved,
    () => saved,
  );
}

/** The saved state right now, for code outside React. */
export const getSaved = (): Saved => saved;

/** False for the few milliseconds before the phone's storage has answered. */
export function useSavedReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => ready,
    () => ready,
  );
}

/** Shows `area` and keeps it as a saved place. Returns a function that puts things back, for Undo. */
export function chooseArea(area: Area): () => void {
  const before = { area: saved.area, places: saved.places };
  const known = area.regionId === 0 || saved.places.some((p) => sameArea(p, area));
  update({ area, places: known ? saved.places : [...saved.places, area].slice(-MAX_PLACES) });
  return () => update(before);
}

/** Forgets a saved place; if it was on show, the Great Britain average takes over. Returns the Undo. */
export function removePlace(area: Area): () => void {
  const before = { area: saved.area, places: saved.places };
  update({ places: saved.places.filter((p) => !sameArea(p, area)), area: sameArea(saved.area, area) ? GB_AREA : saved.area });
  return () => update(before);
}

export const setAppliance = (appliance: string) => update({ appliance });
export const setCustomHalfHours = (customHalfHours: number) => update({ customHalfHours });
export const setFinishBy = (finishBy: string | null) => update({ finishBy });
export const setWelcomed = () => update({ welcomed: true });
export const setCleanAlerts = (cleanAlerts: boolean) => update({ cleanAlerts });
export const setAlertBelow = (alertBelow: number | null) => update({ alertBelow });
export const setOutlookAt = (outlookAt: string | null) => update({ outlookAt });
export const setHighCarbonWarnings = (highCarbonWarnings: boolean) => update({ highCarbonWarnings });
export const setWarnAbove = (warnAbove: number | null) => update({ warnAbove });
export const setOldPushStopped = () => update({ oldPushStopped: true });

/** Sets the reminder for one planned thing, replacing its earlier one and leaving the others. Returns the Undo. */
export function setReminder(reminder: Reminder): () => void {
  const before = saved.reminders;
  update({ reminders: [...before.filter((r) => r.id !== reminder.id), reminder] });
  return () => update({ reminders: before });
}

export function cancelReminder(id: string): () => void {
  const before = saved.reminders;
  update({ reminders: before.filter((r) => r.id !== id) });
  return () => update({ reminders: before });
}

export function setAlertPlan(alertPlan: PlannedAlert[]) {
  if (JSON.stringify(alertPlan) !== JSON.stringify(saved.alertPlan)) update({ alertPlan });
}

export function setWarningPlan(warningPlan: PlannedWarning[]) {
  if (JSON.stringify(warningPlan) !== JSON.stringify(saved.warningPlan)) update({ warningPlan });
}

export function setOutlookPlan(outlookPlan: PlannedOutlook[]) {
  if (JSON.stringify(outlookPlan) !== JSON.stringify(saved.outlookPlan)) update({ outlookPlan });
}
