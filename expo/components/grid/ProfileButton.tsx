import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** Opens Settings, which sits behind this profile button rather than in the tab bar. */
export function ProfileButton({ tint }: { tint?: string }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => router.push("/settings")}
      className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-70"
    >
      <SymbolView {...symbolProps("person.circle")} size={26} tintColor={tint ?? c.foreground} />
    </Pressable>
  );
}
