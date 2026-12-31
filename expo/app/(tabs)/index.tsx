import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";

import { GbEstimateNotice } from "@/components/grid/GbEstimateNotice";
import { LoadFailed } from "@/components/grid/LoadFailed";
import { ProfileButton } from "@/components/grid/ProfileButton";
import { Mix, MixSkeleton } from "@/components/grid/Mix";
import { SavedNotice } from "@/components/grid/SavedNotice";
import { Tape, TapeSkeleton } from "@/components/grid/Tape";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/native";
import { getGridForecast, getGridNow } from "@/lib/api.gen";
import {
  bandAdvice,
  bandLabel,
  bestWindow,
  cleanestHourAhead,
  cleanestLabel,
  cleanestNowCopy,
  clock,
  dayInSentence,
  dayWord,
  forecastHeading,
  forecastTapeLabel,
  deadlineAfter,
  planChoice,
  shareReadingText,
  toBand,
  upcoming,
} from "@/lib/grid";
import { ESTIMATE_COPY, hasReading, hasSlots, isGbEstimate, SAVED_COPY } from "@/lib/gridStatus";
import { readable, useShortScreen } from "@/lib/layout";
import { shareText } from "@/lib/share";
import { useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { bandColors, fonts, onBand, space, useThemeColors } from "@/lib/theme";
import { useCleanAlertPlan } from "@/lib/useCleanAlertPlan";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

export default function NowScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets(true);
  const short = useShortScreen();
  const focused = useIsFocused();
  const toast = useToast();
  const { area, appliance, customHalfHours, finishBy } = useSaved();
  const nowMs = useNow("minute").getTime();

  // While NESO is down the server may answer with a GB-wide Elexon estimate: shown, labelled, never saved.
  const now = useGridData(
    `now.${area.regionId}`,
    () => getGridNow({ regionId: area.regionId, estimate: true }),
    hasReading,
    (r) => !isGbEstimate(r),
  );
  const forecast = useGridData(`forecast.${area.regionId}`, () => getGridForecast({ regionId: area.regionId }), hasSlots);

  const reading = now.data;
  const estimate = reading && isGbEstimate(reading) ? reading.estimate : null;
  const band = reading ? toBand(reading.band) : null;
  const ground = band ? bandColors[band].deep : c.muted;
  const slots = forecast.data ? upcoming(forecast.data.slots, nowMs) : [];
  const day = slots.slice(0, 48);
  const chosen = planChoice(appliance, customHalfHours);
  const cleanest = bestWindow(slots, chosen.halfHours, finishBy ? deadlineAfter(nowMs, finishBy, chosen.halfHours) : undefined);
  const ahead = cleanestHourAhead(slots);
  useCleanAlertPlan(slots, area, forecast.savedAt);
  // Nothing saved and the reading failed: one calm card, not a card per section.
  const unavailable = !reading && now.failed;
  const retryAll = () => {
    void now.retry();
    if (forecast.failed) void forecast.retry();
  };

  return (
    <View className="flex-1 bg-background">
      {focused && band ? <StatusBar style="light" /> : null}
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.group, paddingLeft: insets.left, paddingRight: insets.right }}
        refreshControl={
          <RefreshControl
            refreshing={now.refreshing || forecast.refreshing}
            onRefresh={() => {
              void now.refresh();
              void forecast.refresh();
            }}
            tintColor={band ? onBand.ink : c.mutedForeground}
          />
        }
      >
        {/* The hero is the colour of the grid right now; the strip above it keeps that colour when the list is pulled. */}
        <View style={{ backgroundColor: ground }}>
          <View style={{ position: "absolute", left: 0, right: 0, top: -800, height: 800, backgroundColor: ground }} />
          <View style={[readable, { paddingTop: insets.top + space.item, paddingHorizontal: space.margin, paddingBottom: short ? space.item : space.group }]}>
            <View className="flex-row items-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Area: ${area.regionName}. Change place`}
                onPress={() => router.push("/places")}
                className="min-h-[44px] flex-row items-center gap-inline active:opacity-70"
              >
                <RNText style={{ fontFamily: fonts.semi, fontSize: 17, color: band ? onBand.ink : c.foreground }}>{area.regionName}</RNText>
                <SymbolView {...symbolProps("chevron.down")} size={14} tintColor={band ? onBand.soft : c.mutedForeground} />
              </Pressable>
              <View className="flex-1" />
              <ProfileButton tint={band ? onBand.ink : undefined} />
              {reading && band && !estimate ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share this reading"
                  onPress={() => {
                    void shareText(shareReadingText(reading.regionName, reading.intensity, band, ahead, nowMs)).then((shared) => {
                      if (!shared) toast.show({ message: "Sharing isn't available on this device" });
                    });
                  }}
                  className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-70"
                >
                  <SymbolView {...symbolProps("square.and.arrow.up")} size={20} tintColor={onBand.ink} />
                </Pressable>
              ) : null}
            </View>

            {reading && band ? (
              <View accessible accessibilityLabel={`${Math.round(reading.intensity)} grams of carbon dioxide per kilowatt hour. ${bandLabel(band)}.`}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.stack }}>
                  <RNText
                    style={{ fontFamily: fonts.display, fontSize: short ? 88 : 120, lineHeight: short ? 100 : 140, letterSpacing: -5, color: onBand.ink, fontVariant: ["tabular-nums"] }}
                  >
                    {Math.round(reading.intensity)}
                  </RNText>
                  <RNText style={{ fontFamily: fonts.semi, fontSize: 17, color: onBand.soft }}>gCO₂/kWh</RNText>
                </View>
                <RNText style={{ fontFamily: fonts.semi, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: onBand.ink }}>{bandLabel(band)}</RNText>
                <RNText style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: onBand.soft, marginTop: space.stack }}>
                  {bandAdvice(band)}
                </RNText>
                {ahead && !estimate && !now.stale ? (
                  <RNText style={{ fontFamily: fonts.semi, fontSize: 17, lineHeight: 24, color: onBand.ink, marginTop: space.stack }}>
                    {ahead.startIndex === 0
                      ? cleanestNowCopy(day, nowMs)
                      : `Cleanest hour ahead: ${dayInSentence(ahead.start, nowMs)} ${clock(ahead.start)} to ${clock(ahead.end)}`}
                  </RNText>
                ) : null}
                <RNText style={{ fontFamily: fonts.medium, fontSize: 13, color: onBand.soft, marginTop: space.item }}>
                  {estimate
                    ? ESTIMATE_COPY.hero(estimate.asOf)
                    : now.stale
                      ? SAVED_COPY.hero(reading.from, reading.to)
                      : `Reading for ${clock(reading.from)} to ${clock(reading.to)}`}
                </RNText>
              </View>
            ) : now.failed ? null : (
              <View className="gap-item pt-inset">
                <View className="h-[120px] w-[190px] rounded-card bg-background/60" />
                <View className="h-[30px] w-[220px] rounded-control bg-background/60" />
                <View className="h-[20px] w-[260px] rounded-control bg-background/60" />
              </View>
            )}
          </View>
        </View>

        <View style={readable}>
          {estimate ? (
            <GbEstimateNotice asOf={estimate.asOf} regional={area.regionId !== 0} onRetry={retryAll} retrying={now.retrying} />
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
          {unavailable ? <LoadFailed what="the grid reading" kind={now.failure} onRetry={retryAll} retrying={now.retrying} /> : null}

          {unavailable && day.length === 0 ? null : (
            <Text className={`px-margin pb-item font-semi text-[20px] ${short ? "pt-item" : "pt-group"}`}>{forecastHeading(day, nowMs)}</Text>
          )}
          {day.length > 0 ? (
            <Tape
              slots={day}
              accessibilityLabel={
                cleanest ? `${forecastTapeLabel(day, nowMs)} Cleanest from ${dayInSentence(cleanest.start, nowMs)} ${clock(cleanest.start)}.` : forecastTapeLabel(day, nowMs)
              }
              compact={short}
            />
          ) : unavailable ? null : forecast.failed ? (
            <LoadFailed what="the forecast" kind={forecast.failure} onRetry={forecast.retry} retrying={forecast.retrying} />
          ) : (
            <TapeSkeleton />
          )}

          {cleanest ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${cleanestLabel(chosen)}: ${dayInSentence(cleanest.start, nowMs)} ${clock(cleanest.start)} to ${clock(cleanest.end)}. Open the plan`}
              onPress={() => router.navigate("/plan")}
              className="mx-margin mt-inset min-h-[64px] flex-row items-center gap-item rounded-card bg-card px-inset py-item active:opacity-80"
              style={{ borderWidth: 1, borderColor: c.border }}
            >
              <View className="flex-1">
                <Text className="text-[13px] text-muted-foreground">{`${cleanestLabel(chosen)}${finishBy ? `, done by ${finishBy}` : ""}`}</Text>
                <Text className="font-semi text-[17px]" style={{ fontVariant: ["tabular-nums"] }}>
                  {cleanest.startIndex === 0 ? `Now until ${clock(cleanest.end)}` : `${dayWord(cleanest.start, nowMs)} ${clock(cleanest.start)} to ${clock(cleanest.end)}`}
                </Text>
              </View>
              <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
            </Pressable>
          ) : null}

          {unavailable ? null : (
            <>
              <Text className="px-margin pb-stack pt-group font-semi text-[20px]">Where the power comes from</Text>
              {reading ? <Mix mix={reading.mix} /> : <MixSkeleton />}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
