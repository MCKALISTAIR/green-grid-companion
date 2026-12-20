import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { UNAVAILABLE_COPY } from "@/lib/gridStatus";
import { useThemeColors } from "@/lib/theme";

/** Tinted Retry that shows a spinner and "Trying again…" while the load runs. */
export function RetryButton({ onPress, busy, label = UNAVAILABLE_COPY.action }: { onPress: () => void; busy: boolean; label?: string }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      accessibilityLabel={busy ? UNAVAILABLE_COPY.busy : label}
      disabled={busy}
      onPress={onPress}
      className="min-h-[44px] items-center justify-center rounded-control bg-primary/15 px-4 py-3 active:bg-primary/20 dark:active:bg-primary/[0.18]"
    >
      <View className="flex-row items-center gap-stack">
        {busy ? <ActivityIndicator size="small" color={c.primary} /> : null}
        <Text className="font-semi text-primary">{busy ? UNAVAILABLE_COPY.busy : label}</Text>
      </View>
    </Pressable>
  );
}
