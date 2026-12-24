import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { LoadFailed } from "@/components/grid/LoadFailed";
import { SavedNotice } from "@/components/grid/SavedNotice";
import { useNow } from "@/components/native";
import { hasRegions } from "@/lib/gridStatus";
import { Text } from "@/components/ui/Text";
import { listGridRegions, type ListGridRegionsOutput } from "@/lib/api.gen";
import { bandLabel, ordinal, toBand } from "@/lib/grid";
import { readable } from "@/lib/layout";
import { useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { bandColors, space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

type Region = ListGridRegionsOutput["regions"][number];

export default function RegionsScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const { area } = useSaved();
  const ranking = useGridData("regions", () => listGridRegions(), hasRegions);
  const nowMs = useNow("minute").getTime();
  const regions = ranking.data?.regions ?? [];
  const worst = Math.max(150, ...regions.map((r) => r.intensity));
  const mineIndex = regions.findIndex((r) => r.regionId === area.regionId);
  const mine = regions[mineIndex];

  return (
    <FlatList<Region>
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={regions}
      keyExtractor={(r) => String(r.regionId)}
      contentContainerStyle={{
        paddingTop: insets.top + space.inset,
        paddingBottom: insets.bottom + space.group,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        ...readable,
      }}
      refreshControl={<RefreshControl refreshing={ranking.refreshing} onRefresh={() => void ranking.refresh()} tintColor={c.mutedForeground} />}
      ListHeaderComponent={
        <View className="px-margin pb-inset">
          <Text className="font-display text-[34px] leading-[41px]">Regions</Text>
          <Text className="text-[15px] text-muted-foreground">Great Britain right now, cleanest first</Text>
          {mine ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Your area, ${mine.regionName}: ${ordinal(mineIndex + 1)} cleanest of ${regions.length}, ${Math.round(mine.intensity)} grams, ${bandLabel(toBand(mine.band))}`}
              onPress={() => router.push({ pathname: "/region/[id]", params: { id: String(mine.regionId), name: mine.regionName } })}
              className="mt-inset min-h-[64px] flex-row items-center gap-item rounded-card bg-card px-inset py-item active:opacity-80"
              style={{ borderWidth: 1, borderColor: c.border }}
            >
              <View className="h-[40px] w-[8px] justify-end">
                <View style={{ width: 8, height: 6 + (mine.intensity / worst) * 34, borderRadius: 4, backgroundColor: bandColors[toBand(mine.band)].fill }} />
              </View>
              <View className="flex-1">
                <Text className="font-semi text-[17px]">{mine.regionName}</Text>
                <Text className="text-[13px] text-muted-foreground">{`Your area, ${ordinal(mineIndex + 1)} cleanest of ${regions.length}`}</Text>
              </View>
              <Text className="font-bold text-[17px]" style={{ fontVariant: ["tabular-nums"] }}>
                {Math.round(mine.intensity)} g
              </Text>
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
            </Pressable>
          ) : null}
          {ranking.stale ? (
            <View className="-mx-margin">
              <SavedNotice kind={ranking.failure} savedAt={ranking.savedAt} nowMs={nowMs} onRetry={ranking.retry} retrying={ranking.retrying} />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        ranking.failed ? (
          <LoadFailed what="the regions" kind={ranking.failure} onRetry={ranking.retry} retrying={ranking.retrying} />
        ) : (
          <View className="gap-item px-margin">
            {Array.from({ length: 8 }, (_, i) => (
              <View key={i} className="h-[52px] rounded-control bg-muted" />
            ))}
          </View>
        )
      }
      ItemSeparatorComponent={() => <View className="ml-[76px] mr-margin h-hairline bg-border" />}
      renderItem={({ item, index }) => {
        const band = toBand(item.band);
        const mine = item.regionId === area.regionId;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${index + 1}. ${item.regionName}, ${Math.round(item.intensity)} grams, ${bandLabel(band)}${mine ? ", your area" : ""}`}
            onPress={() => router.push({ pathname: "/region/[id]", params: { id: String(item.regionId), name: item.regionName } })}
            className="min-h-[64px] flex-row items-center gap-item px-margin active:bg-secondary"
          >
            <Text className="w-[24px] font-semi text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {index + 1}
            </Text>
            {/* One bar of the half-hour tape: its height is this region's reading. */}
            <View className="h-[40px] w-[8px] justify-end">
              <View style={{ width: 8, height: 6 + (item.intensity / worst) * 34, borderRadius: 4, backgroundColor: bandColors[band].fill }} />
            </View>
            <View className="flex-1">
              <Text className="font-semi text-[17px]">{item.regionName}</Text>
              {mine ? <Text className="font-medium text-[13px] text-primary">Your area</Text> : null}
            </View>
            <Text className="font-bold text-[17px]" style={{ fontVariant: ["tabular-nums"] }}>
              {Math.round(item.intensity)} g
            </Text>
            <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
          </Pressable>
        );
      }}
    />
  );
}
