import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { fuelKind, fuelLabel } from "@/lib/grid";
import { bandColors, useThemeColors } from "@/lib/theme";

/** Where the power comes from: one row per fuel, largest first. Green is carbon-free, orange is fossil. */
export function Mix({ mix }: { mix: readonly { fuel: string; percent: number }[] }) {
  const c = useThemeColors();
  const rows = mix.filter((m) => m.percent >= 0.1).sort((a, b) => b.percent - a.percent);
  const widest = Math.max(1, ...rows.map((m) => m.percent));
  const tone = { clean: c.primary, fossil: bandColors.high.fill, other: c.mutedForeground };
  return (
    <View className="px-margin">
      {rows.map((m, i) => (
        <View key={m.fuel} className={i > 0 ? "border-t-hairline border-border" : ""}>
          <View className="min-h-[52px] flex-row items-center gap-item">
            <Text className="w-[84px] font-medium">{fuelLabel(m.fuel)}</Text>
            <View className="h-[8px] flex-1 justify-center">
              <View style={{ width: `${(m.percent / widest) * 100}%`, minWidth: 8, height: 8, borderRadius: 4, backgroundColor: tone[fuelKind(m.fuel)] }} />
            </View>
            <Text className="w-[52px] text-right font-semi" style={{ fontVariant: ["tabular-nums"] }}>
              {m.percent < 10 ? m.percent.toFixed(1) : Math.round(m.percent)}%
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function MixSkeleton() {
  return (
    <View className="gap-item px-margin">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} className="h-[40px] rounded-control bg-muted" />
      ))}
    </View>
  );
}
