import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { ESTIMATE_COPY } from "@/lib/gridStatus";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { RetryButton } from "./RetryButton";

/**
 * NESO's feed is down and the reading is GridSense's GB-wide estimate from Elexon grid data:
 * badge it, say when it's from (and that it isn't the region's figure), credit BMRS, offer Retry.
 */
export function GbEstimateNotice({
  asOf,
  regional,
  onRetry,
  retrying,
}: {
  asOf: string;
  /** The user picked a region: say this is not its figure. */
  regional: boolean;
  onRetry: () => void;
  retrying: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      accessibilityRole="summary"
      testID="gb-estimate-notice"
      className="mx-margin mt-inset gap-item rounded-card bg-card px-inset py-inset"
      style={{ borderWidth: 1, borderColor: c.border }}
    >
      <View className="flex-row items-start gap-item">
        <View className="h-[32px] w-[32px] items-center justify-center rounded-control bg-muted">
          <SymbolView {...symbolProps("chart.bar")} size={18} tintColor={c.mutedForeground} />
        </View>
        <View className="flex-1 gap-inline">
          <View className="self-start rounded-full bg-primary/15 px-[10px] py-[2px]" testID="gb-estimate-badge">
            <Text className="font-semi text-[13px] leading-[18px] text-primary">{ESTIMATE_COPY.badge}</Text>
          </View>
          <Text accessibilityRole="header" className="font-semi text-[17px] leading-[22px]">
            {ESTIMATE_COPY.title}
          </Text>
          <Text className="text-[15px] leading-[21px] text-muted-foreground">{ESTIMATE_COPY.body(asOf, regional)}</Text>
          <Text className="text-[12px] leading-[17px] text-muted-foreground">{ESTIMATE_COPY.attribution(new Date(asOf).getFullYear())}</Text>
        </View>
      </View>
      <View className="items-start pl-[44px]">
        <RetryButton onPress={onRetry} busy={retrying} label={ESTIMATE_COPY.action} />
      </View>
    </View>
  );
}
