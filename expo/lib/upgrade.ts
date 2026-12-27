// First launch after updating from GridSense 1.6.0: bring its settings across and stop what it left scheduled.
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState, Platform, Settings } from "react-native";

import { ApiError, getGridNow, stopOldAppPush } from "./api.gen";
import { readLegacy, readOldPushToken, type Legacy } from "./legacy";
import {
  chooseArea,
  GB_AREA,
  setAlertBelow,
  setCleanAlerts,
  setHighCarbonWarnings,
  setOldPushStopped,
  setOutlookAt,
  setWarnAbove,
  useSaved,
  useSavedReady,
  type Area,
} from "./store";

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
  if (legacy.highWarnings) {
    setWarnAbove(legacy.warnAbove);
    setHighCarbonWarnings(true);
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

function oldPushTokenOnPhone(): string | null {
  if (Platform.OS !== "ios") return null;
  try {
    return readOldPushToken((key) => Settings.get(key));
  } catch {
    return null;
  }
}

/**
 * 1.6.0 could have the server send its daily outlook. This app plans its own, so the server's would be a second copy
 * the person could not turn off here. Asks the website to remove this phone's old sign-up, at launch and on each return
 * to the app until the website has answered. Off iPhone, or with no sign-up, there is nothing to do.
 */
export function useStopOldAppPush(): void {
  const ready = useSavedReady();
  const { oldPushStopped } = useSaved();
  useEffect(() => {
    if (!ready || oldPushStopped) return;
    const deviceToken = oldPushTokenOnPhone();
    if (!deviceToken) {
      setOldPushStopped();
      return;
    }
    let sending = false;
    const send = () => {
      if (sending) return;
      sending = true;
      stopOldAppPush({ deviceToken })
        .then(
          () => setOldPushStopped(),
          (error: unknown) => {
            // A refused token will be refused every time; anything else is tried again later.
            if (error instanceof ApiError && error.status === 400) setOldPushStopped();
          },
        )
        .finally(() => {
          sending = false;
        });
    };
    send();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") send();
    });
    return () => sub.remove();
  }, [ready, oldPushStopped]);
}
