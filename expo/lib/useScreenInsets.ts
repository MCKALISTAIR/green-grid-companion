import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

const IOS_TAB_BAR = 64;

/**
 * Padding for a tab screen's scroll content. `fullBleed` is a tab that turned the automatic
 * insets off so its hero can run under the status bar.
 *
 * Left and right always follow the safe area. On a folded iPhone Duo the status items and the
 * native tab bar sit in a side rail, and NativeTabs only insets the first scroll view vertically.
 */
export function useScreenInsets(fullBleed = false): { top: number; bottom: number; left: number; right: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const side = { left: insets.left, right: insets.right };
  if (Platform.OS === "web") return { top: insets.top, bottom: clearance, ...side };
  if (Platform.OS === "android") return { top: insets.top, bottom: fullBleed ? insets.bottom : 0, ...side };
  return fullBleed ? { top: insets.top, bottom: insets.bottom + IOS_TAB_BAR, ...side } : { top: 0, bottom: 0, ...side };
}
