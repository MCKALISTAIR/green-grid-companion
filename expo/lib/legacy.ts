// GridSense 1.6.0, the earlier iPhone app, kept its settings in the phone's standard preferences under "CapacitorStorage.".
// This app installs over it as an update, so on first launch those settings are still there. Read once, they bring the
// person's places and alerts across instead of asking again. Pure, so bun can test it; lib/upgrade.ts reads the phone.
import { ALERT_BELOW_MAX, ALERT_BELOW_MIN, WARN_ABOVE_MAX, WARN_ABOVE_MIN } from "./grid";
import { checkPostcode } from "./postcode";

export const LEGACY_PREFIX = "CapacitorStorage.";
const NATIONAL = "GB";

export interface Legacy {
  /** Outward codes to keep as places, oldest first; the one 1.6.0 was showing is last. */
  postcodes: string[];
  /** 1.6.0 was showing the Great Britain average. */
  national: boolean;
  cleanAlerts: boolean;
  /** 1.6.0's low-carbon alert level, kept within this app's range. */
  alertBelow: number | null;
  highWarnings: boolean;
  /** 1.6.0's high-carbon warning level, kept within this app's range. */
  warnAbove: number | null;
  /** The daily outlook's time, when 1.6.0 had it on. */
  outlookAt: string | null;
}

type Read = (key: string) => unknown;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function parsed(v: unknown): unknown {
  if (typeof v !== "string") return null;
  try {
    return JSON.parse(v) as unknown;
  } catch {
    return null;
  }
}

function outward(v: unknown): string | null {
  if (typeof v !== "string" || v.trim().toUpperCase() === NATIONAL) return null;
  const checked = checkPostcode(v);
  return checked.ok ? checked.outward : null;
}

/** What 1.6.0 left behind, or null when it left nothing worth bringing across. `read` gets a raw preference by full key. */
export function readLegacy(read: Read): Legacy | null {
  const get = (key: string) => read(LEGACY_PREFIX + key);
  const current = get("gridgreen-postcode");
  const national = typeof current === "string" && current.trim().toUpperCase() === NATIONAL;
  const saved = parsed(get("gridgreen-saved-locations"));
  const places = Array.isArray(saved) ? saved.map((p) => (isRecord(p) ? outward(p["postcode"]) : null)) : [];
  // The place on show goes last so it ends up on show here too; a repeat keeps its last position.
  const all = [...places, outward(current)].filter((p): p is string => p !== null);
  const postcodes = all.filter((p, i) => all.lastIndexOf(p) === i);

  const prefs = parsed(get("gridgreen-notification-prefs"));
  const level = (on: boolean, key: string, min: number, max: number) => {
    const value = isRecord(prefs) ? prefs[key] : undefined;
    return on && typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : null;
  };
  const cleanAlerts = isRecord(prefs) && prefs["lowIntensityEnabled"] === true;
  const alertBelow = level(cleanAlerts, "lowIntensityThreshold", ALERT_BELOW_MIN, ALERT_BELOW_MAX);
  const highWarnings = isRecord(prefs) && prefs["highIntensityEnabled"] === true;
  const warnAbove = level(highWarnings, "highIntensityThreshold", WARN_ABOVE_MIN, WARN_ABOVE_MAX);
  const time = isRecord(prefs) ? prefs["dailyForecastTime"] : undefined;
  const outlookAt =
    isRecord(prefs) && prefs["dailyForecastEnabled"] === true && typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      ? time
      : null;

  if (postcodes.length === 0 && !national && !cleanAlerts && !highWarnings && outlookAt === null) return null;
  return { postcodes, national, cleanAlerts, alertBelow, highWarnings, warnAbove, outlookAt };
}

/**
 * The push token 1.6.0 gave the server once the server had agreed to send its daily outlook, or null. 1.6.0 kept it
 * as `{ deviceToken, time, postcode, confirmedAt }`; only the token is needed to ask the server to stop.
 */
export function readOldPushToken(read: Read): string | null {
  const confirmation = parsed(read(LEGACY_PREFIX + "gridsense-daily-outlook-server"));
  const token = isRecord(confirmation) ? confirmation["deviceToken"] : undefined;
  return typeof token === "string" && /^[0-9a-fA-F]{64,200}$/.test(token) ? token : null;
}
