import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { CONNECTION_COPY, UNAVAILABLE_COPY, type FailureKind } from "@/lib/gridStatus";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { RetryButton } from "./RetryButton";

/**
 * Nothing saved and the load failed. When NESO's feed is down (our server
 * answered 5xx) it says so calmly; otherwise it points at the connection.
 */
export function LoadFailed({
  what,
  onRetry,
  kind = null,
  retrying = false,
}: {
  what: string;
  onRetry: () => void;
  kind?: FailureKind | null;
  retrying?: boolean;
}) {
  const c = useThemeColors();
  const outage = kind === "outage";
  return (
    <View
      accessibilityRole="summary"
      testID={outage ? "grid-unavailable" : "load-failed"}
      className="mx-margin mt-inset gap-item rounded-card bg-card px-inset py-inset"
      style={{ borderWidth: 1, borderColor: c.border }}
    >
      <View className="flex-row items-start gap-item">
        <View className="h-[32px] w-[32px] items-center justify-center rounded-control bg-muted">
          <SymbolView
            {...symbolProps(outage ? "exclamationmark.triangle" : "wifi", { android: outage ? "warning" : "wifi" })}
            size={18}
            tintColor={c.mutedForeground}
          />
        </View>
        <View className="flex-1 gap-inline">
          <Text accessibilityRole="header" className="font-semi text-[17px] leading-[22px]">
            {outage ? UNAVAILABLE_COPY.title : CONNECTION_COPY.title(what)}
          </Text>
          <Text className="text-[15px] leading-[21px] text-muted-foreground">{outage ? UNAVAILABLE_COPY.body : CONNECTION_COPY.body}</Text>
        </View>
      </View>
      <View className="items-start pl-[44px]">
        <RetryButton onPress={onRetry} busy={retrying} />
      </View>
    </View>
  );
}
