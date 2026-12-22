// "Use my location": one rough position, asked for only when the person taps the button.
import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// A shell built before location was added has no ExpoLocation module; importing the package there would crash at launch.
export const locationAvailable: boolean = Platform.OS === "web" || requireOptionalNativeModule("ExpoLocation") != null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Location = locationAvailable ? (require("expo-location") as typeof import("expo-location")) : null;

export type PositionResult =
  | { ok: true; latitude: number; longitude: number }
  /** missing: this build has no location support. denied: the person said no. blocked: only the phone's settings can turn it on. */
  | { ok: false; reason: "missing" | "denied" | "blocked" | "failed" };

export const LOCATION_COPY: Record<Exclude<PositionResult, { ok: true }>["reason"], string> = {
  missing: "Location needs the latest version of GridSense. Enter a postcode instead.",
  denied: "Location is off for GridSense. Enter a postcode instead.",
  blocked: "Location is off for GridSense. Turn it on in your phone's settings, or enter a postcode instead.",
  failed: "Couldn't get your location. Try again, or enter a postcode instead.",
};

// About a kilometre: enough to find a grid region, and all that ever leaves the phone.
const round = (value: number) => Math.round(value * 100) / 100;

export async function roughPosition(): Promise<PositionResult> {
  if (!Location) return { ok: false, reason: "missing" };
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { ok: false, reason: permission.canAskAgain ? "denied" : "blocked" };
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    return { ok: true, latitude: round(position.coords.latitude), longitude: round(position.coords.longitude) };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/** granted: go straight ahead. ask: the system prompt has not been answered, so explain first. */
export async function locationPermission(): Promise<"granted" | "ask" | "blocked" | "missing"> {
  if (!Location) return "missing";
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.granted) return "granted";
    return permission.canAskAgain ? "ask" : "blocked";
  } catch {
    return "ask";
  }
}
