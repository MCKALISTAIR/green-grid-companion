import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { SAVED_COPY, savedNoticeBody, type FailureKind } from "@/lib/gridStatus";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { RetryButton } from "./RetryButton";

/** Saved figures are on screen because the last refresh failed: say so, from when, and offer Retry. */
export function SavedNotice({
  kind,
  savedAt,
  nowMs,
  onRetry,
  retrying,
}: {
  kind: FailureKind | null;
  savedAt: number | undefined;
  nowMs: number;
  onRetry: () => void;
  retrying: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      accessibilityRole="summary"
      testID="saved-notice"
      className="mx-margin mt-inset gap-item rounded-card bg-card px-inset py-inset"
      style={{ borderWidth: 1, borderColor: c.border }}
    >
      <View className="flex-row items-start gap-item">
        <View className="h-[32px] w-[32px] items-center justify-center rounded-control bg-muted">
          <SymbolView {...symbolProps("clock", { android: "schedule" })} size={18} tintColor={c.mutedForeground} />
        </View>
        <View className="flex-1 gap-inline">
          <Text accessibilityRole="header" className="font-semi text-[17px] leading-[22px]">
            {SAVED_COPY.title}
          </Text>
          <Text className="text-[15px] leading-[21px] text-muted-foreground">{savedNoticeBody(kind, savedAt, nowMs)}</Text>
        </View>
      </View>
      <View className="items-start pl-[44px]">
        <RetryButton onPress={onRetry} busy={retrying} />
      </View>
    </View>
  );
}
