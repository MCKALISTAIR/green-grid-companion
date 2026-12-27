// First launch after updating from GridSense 1.6.0: bring its settings across and stop what it left scheduled.
import * as Notifications from "expo-notifications";
import { Platform, Settings } from "react-native";

import { getGridNow } from "./api.gen";
import { readLegacy, type Legacy } from "./legacy";
import { chooseArea, GB_AREA, setAlertBelow, setCleanAlerts, setOutlookAt, type Area } from "./store";

/** 1.6.0 only ever shipped on iPhone, where its settings sit in the standard preferences. */
export function legacyOnPhone(): Legacy | null {
  if (Platform.OS !== "ios") return null;
  try {
    return readLegacy((key) => Settings.get(key));
  } catch {
    return null;
  }
}

/**
 * Saves 1.6.0's places and alert choices here. Each postcode is looked up as a typed one would be; one that fails is
 * left out. True when an area is now on show, so the first-launch question can be skipped.
 */
export async function bringAcross(legacy: Legacy): Promise<boolean> {
  const found = await Promise.allSettled(
    legacy.postcodes.map(async (postcode): Promise<Area> => {
      const reading = await getGridNow({ postcode });
      return { regionId: reading.regionId, regionName: reading.regionName, postcode };
    }),
  );
  const areas = found.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  for (const area of areas) chooseArea(area);
  if (legacy.national) chooseArea(GB_AREA);
  if (legacy.cleanAlerts) {
    setAlertBelow(legacy.alertBelow);
    setCleanAlerts(true);
  }
  if (legacy.outlookAt) setOutlookAt(legacy.outlookAt);
  return areas.length > 0 || legacy.national;
}

/**
 * 1.6.0 scheduled its own notifications, including a daily one that repeats with the text it had when set. An update
 * keeps them, so they would keep arriving. Everything this app schedules carries `data.lov`; on first launch anything
 * pending without it is 1.6.0's.
 */
export async function cancelOldAppNotifications(): Promise<void> {
  if (Platform.OS !== "ios") return;
  try {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of pending) {
      if (request.content.data?.["lov"] === undefined) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  } catch {
    // Nothing to tell the person: at worst an old reminder still arrives.
  }
}
