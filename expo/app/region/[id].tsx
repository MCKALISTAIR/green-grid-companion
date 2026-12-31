import { Stack, useLocalSearchParams } from "expo-router";
import { Platform, RefreshControl, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GbEstimateNotice } from "@/components/grid/GbEstimateNotice";
import { LoadFailed } from "@/components/grid/LoadFailed";
import { SavedNotice } from "@/components/grid/SavedNotice";
import { hasReading, hasSlots, isGbEstimate } from "@/lib/gridStatus";
import { Mix, MixSkeleton } from "@/components/grid/Mix";
import { Tape, TapeSkeleton } from "@/components/grid/Tape";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/native";
import { getGridForecast, getGridNow } from "@/lib/api.gen";
import { bandLabel, forecastHeading, forecastTapeLabel, toBand, upcoming } from "@/lib/grid";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { chooseArea, useSaved } from "@/lib/store";
import { bandColors, fonts, space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";

export default function RegionScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const parsed = Number(params.id);
  const regionId = Number.isInteger(parsed) && parsed >= 1 && parsed <= 14 ? parsed : 1;
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { area } = useSaved();
  const nowMs = useNow("minute").getTime();

  const now = useGridData(`now.${regionId}`, () => getGridNow({ regionId, estimate: true }), hasReading, (r) => !isGbEstimate(r));
  const forecast = useGridData(`forecast.${regionId}`, () => getGridForecast({ regionId }), hasSlots);
  const reading = now.data;
  // NESO down: a GB-wide Elexon estimate, never this region's figure or name.
  const estimate = reading && isGbEstimate(reading) ? reading.estimate : null;
  const band = reading ? toBand(reading.band) : null;
  const day = forecast.data ? upcoming(forecast.data.slots, nowMs).slice(0, 48) : [];
  const name = (estimate ? undefined : reading?.regionName) ?? params.name ?? "Region";
  const mine = area.regionId === regionId;
  const unavailable = !reading && now.failed;
  const retryAll = () => {
    void now.retry();
    if (forecast.failed) void forecast.retry();
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: name,
          headerBackTitle: "Regions",
          headerShadowVisible: false,
          headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
          contentStyle: { backgroundColor: c.background },
        }}
      />
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        refreshControl={
          <RefreshControl
            refreshing={now.refreshing || forecast.refreshing}
            onRefresh={() => {
              void now.refresh();
              void forecast.refresh();
            }}
            tintColor={c.mutedForeground}
          />
        }
      >
        <View style={readable}>
          {reading && band ? (
            <View className="px-margin" accessible accessibilityLabel={`${Math.round(reading.intensity)} grams of carbon dioxide per kilowatt hour. ${bandLabel(band)}.`}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.stack }}>
                <RNText style={{ fontFamily: fonts.display, fontSize: 88, lineHeight: 104, letterSpacing: -3, color: c.foreground, fontVariant: ["tabular-nums"] }}>
                  {Math.round(reading.intensity)}
                </RNText>
                <RNText style={{ fontFamily: fonts.semi, fontSize: 17, color: c.mutedForeground }}>gCO₂/kWh</RNText>
              </View>
              <View className="flex-row items-center gap-stack">
                <View style={{ width: 8, height: 22, borderRadius: 4, backgroundColor: bandColors[band].fill }} />
                <Text className="font-semi text-[22px]">{bandLabel(band)}</Text>
              </View>
            </View>
          ) : unavailable ? (
            <LoadFailed what="this region's reading" kind={now.failure} onRetry={retryAll} retrying={now.retrying} />
          ) : (
            <View className="gap-item px-margin">
              <View className="h-[96px] w-[170px] rounded-card bg-muted" />
              <View className="h-[26px] w-[200px] rounded-control bg-muted" />
            </View>
          )}

          {estimate ? (
            <GbEstimateNotice asOf={estimate.asOf} regional onRetry={retryAll} retrying={now.retrying} />
          ) : null}
          {reading && now.stale ? (
            <SavedNotice
              kind={now.failure}
              savedAt={now.savedAt ?? Date.parse(reading.from)}
              nowMs={nowMs}
              onRetry={retryAll}
              retrying={now.retrying}
            />
          ) : null}

          {unavailable && day.length === 0 ? null : (
            <>
              <Text className="px-margin pb-item pt-group font-semi text-[20px]">{forecastHeading(day, nowMs)}</Text>
              {day.length > 0 ? (
                <Tape slots={day} accessibilityLabel={forecastTapeLabel(day, nowMs, name)} />
              ) : forecast.failed ? (
                <LoadFailed what="the forecast" kind={forecast.failure} onRetry={forecast.retry} retrying={forecast.retrying} />
              ) : (
                <TapeSkeleton />
              )}
            </>
          )}

          {unavailable ? null : (
            <>
              <Text className="px-margin pb-stack pt-group font-semi text-[20px]">Where the power comes from</Text>
              {reading ? <Mix mix={reading.mix} /> : <MixSkeleton />}
            </>
          )}

          <View className="px-margin pt-group">
            {mine ? (
              <Text className="font-medium text-primary">This is your area</Text>
            ) : (
              <Button
                className="min-h-[52px]"
                onPress={() => {
                  const undo = chooseArea({ regionId, regionName: name, postcode: null });
                  success();
                  toast.show({ message: `Area set to ${name}`, action: { label: "Undo", onPress: undo } });
                }}
              >
                Use as my area
              </Button>
            )}
          </View>
        </View>
      </ScrollView>
    </>
  );
}
