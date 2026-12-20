import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";

import { LoadFailed } from "@/components/grid/LoadFailed";
import { SavedNotice } from "@/components/grid/SavedNotice";
import { hasSlots } from "@/lib/gridStatus";
import { Tape, TapeSkeleton } from "@/components/grid/Tape";
import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/native";
import { getGridForecast } from "@/lib/api.gen";
import { APPLIANCES, averageOf, bestWindow, clock, dayWord, durationLabel, savingPercent, upcoming } from "@/lib/grid";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { setAppliance, setReminder, useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { fonts, space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

export default function PlanScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const toast = useToast();
  const { area, appliance, reminder } = useSaved();
  const nowMs = useNow("minute").getTime();
  const permission = useNotificationPermission().state;
  const [asking, setAsking] = useState(false);

  const forecast = useGridData(`forecast.${area.regionId}`, () => getGridForecast({ regionId: area.regionId }), hasSlots);
  const slots = forecast.data ? upcoming(forecast.data.slots, nowMs) : [];
  const chosen = APPLIANCES.find((a) => a.id === appliance) ?? APPLIANCES[0];
  const best = bestWindow(slots, chosen.halfHours);
  const saving = best ? savingPercent(averageOf(slots, 0, chosen.halfHours), best.average) : 0;
  const startsNow = best?.startIndex === 0;
  const reminderSet = !!best && !!reminder && reminder.at === best.start && Date.parse(reminder.at) > nowMs;

  const save = () => {
    if (!best) return;
    const previous = reminder;
    setReminder({ at: best.start, applianceName: chosen.name });
    success();
    toast.show({ message: `Reminder set for ${clock(best.start)}`, action: { label: "Undo", onPress: () => setReminder(previous) } });
  };

  const remind = () => {
    if (!best) return;
    if (permission === "granted" || permission === "provisional") save();
    else setAsking(true);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: insets.top + space.inset, paddingBottom: insets.bottom + space.group }}
        refreshControl={<RefreshControl refreshing={forecast.refreshing} onRefresh={() => void forecast.refresh()} tintColor={c.mutedForeground} />}
      >
        <View style={readable}>
          <View className="px-margin">
            <Text className="font-display text-[34px] leading-[41px]">Plan</Text>
            <Text className="text-[15px] text-muted-foreground">{`Cleanest start for the ${chosen.name.toLowerCase()} in ${area.regionName}`}</Text>
          </View>

          {forecast.stale && slots.length > 0 ? (
            <SavedNotice kind={forecast.failure} savedAt={forecast.savedAt} nowMs={nowMs} onRetry={forecast.retry} retrying={forecast.retrying} />
          ) : null}

          {best ? (
            <View className="px-margin pt-group" accessible accessibilityLabel={`Start ${startsNow ? "now" : `${dayWord(best.start, nowMs)} at ${clock(best.start)}`}. Finishes at ${clock(best.end)}.`}>
              <RNText style={{ fontFamily: fonts.semi, fontSize: 17, color: c.primary }}>{startsNow ? "Start now" : `Start ${dayWord(best.start, nowMs).toLowerCase()} at`}</RNText>
              <RNText style={{ fontFamily: fonts.display, fontSize: 96, lineHeight: 112, letterSpacing: -4, color: c.foreground, fontVariant: ["tabular-nums"] }}>
                {clock(best.start)}
              </RNText>
              <Text className="font-medium text-[17px]">{`Finishes at ${clock(best.end)}, averaging ${Math.round(best.average)} g`}</Text>
              <Text className="pt-inline text-[15px] text-muted-foreground">
                {startsNow
                  ? "Nothing cleaner is forecast in the next two days."
                  : saving > 0
                    ? `${saving}% less carbon than starting now.`
                    : "About the same carbon as starting now."}
              </Text>
            </View>
          ) : forecast.failed && slots.length === 0 ? (
            <LoadFailed what="the forecast" kind={forecast.failure} onRetry={forecast.retry} retrying={forecast.retrying} />
          ) : (
            <View className="gap-item px-margin pt-group">
              <View className="h-[22px] w-[140px] rounded-control bg-muted" />
              <View className="h-[100px] w-[250px] rounded-card bg-muted" />
              <View className="h-[22px] w-[280px] rounded-control bg-muted" />
            </View>
          )}

          <View className="pt-group">
            {best ? (
              <Tape
                slots={slots.slice(0, Math.max(48, best.startIndex + best.halfHours + 6))}
                highlight={best}
                accessibilityLabel={`Forecast with the cleanest ${durationLabel(best.halfHours)} picked out.`}
              />
            ) : forecast.failed ? null : (
              <TapeSkeleton />
            )}
          </View>

          {best && !startsNow ? (
            <View className="gap-stack px-margin pt-inset">
              {reminderSet ? (
                <>
                  <View className="min-h-[44px] flex-row items-center gap-stack">
                    <SymbolView {...symbolProps("bell.fill", { android: "notifications" })} size={20} tintColor={c.primary} />
                    <Text className="flex-1 font-semi">{`Reminder set for ${dayWord(best.start, nowMs).toLowerCase()} at ${clock(best.start)}`}</Text>
                  </View>
                  <Button
                    variant="tinted"
                    onPress={() => {
                      const previous = reminder;
                      setReminder(null);
                      tick();
                      toast.show({ message: "Reminder cancelled", action: { label: "Undo", onPress: () => setReminder(previous) } });
                    }}
                  >
                    Cancel reminder
                  </Button>
                </>
              ) : permission === "denied" ? (
                <Text className="text-[15px] text-muted-foreground">
                  {Platform.OS === "web"
                    ? "Reminders are available once GridSense is installed on your phone."
                    : "Reminders need notifications, which are off for GridSense. Turn them on in your phone's settings to be told when the window starts."}
                </Text>
              ) : (
                <Button className="min-h-[52px]" onPress={remind}>{`Remind me at ${clock(best.start)}`}</Button>
              )}
            </View>
          ) : null}

          <Text className="px-margin pb-stack pt-group font-bold text-[22px]">What are you running?</Text>
          <View className="px-margin">
            {APPLIANCES.map((a, i) => {
              const selected = a.id === chosen.id;
              return (
                <View key={a.id} className={i > 0 ? "border-t-hairline border-border" : ""}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${a.name}, ${durationLabel(a.halfHours)}`}
                    onPress={() => {
                      if (!selected) tick();
                      setAppliance(a.id);
                    }}
                    className="min-h-[56px] flex-row items-center gap-item active:opacity-60"
                  >
                    <View className="w-[24px] items-center">
                      {selected ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
                    </View>
                    <Text className={selected ? "flex-1 font-semi text-[17px]" : "flex-1 text-[17px]"}>{a.name}</Text>
                    <Text className="text-[15px] text-muted-foreground">{durationLabel(a.halfHours)}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <NotificationPrimer
        when={asking}
        symbol="bell.badge"
        title="A nudge when the power is cleanest"
        body="GridSense will tell you once, at the start of the window you picked. Nothing else."
        onAnswer={(allowed) => {
          setAsking(false);
          if (allowed) save();
        }}
      />
    </View>
  );
}
