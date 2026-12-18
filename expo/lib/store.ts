// What this phone remembers: the area it shows, the appliance last planned and one reminder.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { ApplianceId } from "./grid";

export interface Area {
  regionId: number;
  regionName: string;
  postcode: string | null;
}

export interface Reminder {
  /** ISO start of the window. */
  at: string;
  applianceName: string;
}

interface Saved {
  area: Area;
  appliance: ApplianceId;
  reminder: Reminder | null;
}

export const GB_AREA: Area = { regionId: 0, regionName: "Great Britain", postcode: null };

const KEY = "gridsense.saved.v1";
let saved: Saved = { area: GB_AREA, appliance: "washing", reminder: null };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    saved = { ...saved, ...parsed };
    emit();
  })
  .catch(() => {});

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

export const setArea = (area: Area) => update({ area });
export const setAppliance = (appliance: ApplianceId) => update({ appliance });
export const setReminder = (reminder: Reminder | null) => update({ reminder });
