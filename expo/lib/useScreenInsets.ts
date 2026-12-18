import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

const IOS_TAB_BAR = 64;

/**
 * Top and bottom padding for a tab screen's scroll content. `fullBleed` is a tab that turned the automatic
 * insets off so its hero can run under the status bar.
 */
export function useScreenInsets(fullBleed = false): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  if (Platform.OS === "web") return { top: insets.top, bottom: clearance };
  if (Platform.OS === "android") return { top: insets.top, bottom: fullBleed ? insets.bottom : 0 };
  return fullBleed ? { top: insets.top, bottom: insets.bottom + IOS_TAB_BAR } : { top: 0, bottom: 0 };
}
