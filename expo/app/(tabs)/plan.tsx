import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";

import { LoadFailed } from "@/components/grid/LoadFailed";
import { ProfileButton } from "@/components/grid/ProfileButton";
import { SavedNotice } from "@/components/grid/SavedNotice";
import { hasSlots } from "@/lib/gridStatus";
import { Tape, TapeSkeleton } from "@/components/grid/Tape";
import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { DateField, Stepper, Toggle, useNow } from "@/components/native";
import { getGridForecast } from "@/lib/api.gen";
import {
  APPLIANCES,
  averageOf,
  bestWindow,
  choicePhrase,
  clock,
  CUSTOM_ID,
  CUSTOM_MAX,
  CUSTOM_MIN,
  dayInSentence,
  dayWord,
  deadlineAfter,
  durationLabel,
  nothingCleanerCopy,
  planChoice,
  savingPercent,
  sharePlanText,
  upcoming,
} from "@/lib/grid";
import { success, tick } from "@/lib/haptics";
import { readable, useShortScreen } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { shareText } from "@/lib/share";
import { cancelReminder, setAppliance, setCustomHalfHours, setFinishBy, setReminder, useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { fonts, space, useThemeColors } from "@/lib/theme";
import { useCleanAlertPlan } from "@/lib/useCleanAlertPlan";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

export default function PlanScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const short = useShortScreen();
  const toast = useToast();
  const { area, appliance, customHalfHours, finishBy, reminders } = useSaved();
  const nowMs = useNow("minute").getTime();
  const permission = useNotificationPermission().state;
  const [asking, setAsking] = useState(false);

  const forecast = useGridData(`forecast.${area.regionId}`, () => getGridForecast({ regionId: area.regionId }), hasSlots);
  const slots = forecast.data ? upcoming(forecast.data.slots, nowMs) : [];
  const chosen = planChoice(appliance, customHalfHours);
  const endBy = finishBy ? deadlineAfter(nowMs, finishBy, chosen.halfHours) : undefined;
  const best = bestWindow(slots, chosen.halfHours, endBy);
  useCleanAlertPlan(slots, area, forecast.savedAt);
  const saving = best ? savingPercent(averageOf(slots, 0, chosen.halfHours), best.average) : 0;
  const startsNow = best?.startIndex === 0;
  const pending = reminders.filter((r) => Date.parse(r.at) > nowMs).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const reminderSet = !!best && pending.some((r) => r.id === chosen.id && r.at === best.start);
  // Reminders for other runs, or for this one at a time the plan has since moved on from.
  const others = pending.filter((r) => !(best && r.id === chosen.id && r.at === best.start));
  const finishDate = new Date(nowMs);
  if (finishBy) finishDate.setHours(Number(finishBy.slice(0, 2)), Number(finishBy.slice(3, 5)), 0, 0);

  const save = () => {
    if (!best) return;
    const undo = setReminder({ id: chosen.id, at: best.start, applianceName: chosen.name });
    success();
    toast.show({ message: `Reminder set for ${clock(best.start)}`, action: { label: "Undo", onPress: undo } });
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
        contentContainerStyle={{
          paddingTop: insets.top + space.inset,
          paddingBottom: insets.bottom + space.group,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        refreshControl={<RefreshControl refreshing={forecast.refreshing} onRefresh={() => void forecast.refresh()} tintColor={c.mutedForeground} />}
      >
        <View style={readable}>
          <View className="flex-row items-start px-margin">
            <View className="flex-1">
              <Text className="font-semi text-[28px] leading-[34px]">Plan</Text>
              <Text className="text-[16px] text-muted-foreground">{`Cleanest start for ${choicePhrase(chosen)} in ${area.regionName}${finishBy ? `, done by ${finishBy}` : ""}`}</Text>
            </View>
            <ProfileButton />
          </View>

          {forecast.stale && slots.length > 0 ? (
            <SavedNotice kind={forecast.failure} savedAt={forecast.savedAt} nowMs={nowMs} onRetry={forecast.retry} retrying={forecast.retrying} />
          ) : null}

          {best ? (
            <View className="px-margin pt-group" accessible accessibilityLabel={`Start ${startsNow ? "now" : `${dayInSentence(best.start, nowMs)} at ${clock(best.start)}`}. Finishes at ${clock(best.end)}.`}>
              <RNText style={{ fontFamily: fonts.semi, fontSize: 17, color: c.primary }}>{startsNow ? "Start now" : `Start ${dayInSentence(best.start, nowMs)} at`}</RNText>
              <RNText style={{ fontFamily: fonts.display, fontSize: short ? 72 : 96, lineHeight: short ? 84 : 112, letterSpacing: -4, color: c.foreground, fontVariant: ["tabular-nums"] }}>
                {clock(best.start)}
              </RNText>
              <Text className="font-medium text-[17px]">{`Finishes at ${clock(best.end)}, averaging ${Math.round(best.average)} g`}</Text>
              <Text className="pt-inline text-[16px] text-muted-foreground">
                {startsNow
                  ? finishBy
                    ? `Nothing cleaner is forecast that finishes by ${finishBy}.`
                    : nothingCleanerCopy(slots, nowMs)
                  : saving > 0
                    ? `${saving}% less carbon than starting now.`
                    : "About the same carbon as starting now."}
              </Text>
            </View>
          ) : slots.length > 0 ? (
            <Text className="px-margin pt-group text-[17px] text-muted-foreground">
              {`The forecast has no unbroken ${durationLabel(chosen.halfHours)}${finishBy ? ` that finishes by ${finishBy}` : ""}. Try a shorter run${finishBy ? " or a later finish" : ""}.`}
            </Text>
          ) : forecast.failed ? (
            <LoadFailed what="the forecast" kind={forecast.failure} onRetry={forecast.retry} retrying={forecast.retrying} />
          ) : (
            <View className="gap-item px-margin pt-group">
              <View className="h-[22px] w-[140px] rounded-control bg-muted" />
              <View className="h-[100px] w-[250px] rounded-card bg-muted" />
              <View className="h-[22px] w-[280px] rounded-control bg-muted" />
            </View>
          )}

          <View className={short ? "pt-inline" : "pt-group"}>
            {best ? (
              <Tape
                compact={short}
                slots={slots.slice(0, Math.max(48, best.startIndex + best.halfHours + 6))}
                highlight={best}
                accessibilityLabel={`Forecast with the cleanest ${durationLabel(best.halfHours)} picked out.`}
              />
            ) : forecast.failed || slots.length > 0 ? null : (
              <TapeSkeleton />
            )}
          </View>

          {best && !startsNow ? (
            <View className="gap-stack px-margin pt-inset">
              {reminderSet ? (
                <>
                  <View className="min-h-[44px] flex-row items-center gap-stack">
                    <SymbolView {...symbolProps("bell.fill", { android: "notifications" })} size={20} tintColor={c.primary} />
                    <Text className="flex-1 font-semi">{`Reminder set for ${dayInSentence(best.start, nowMs)} at ${clock(best.start)}`}</Text>
                  </View>
                  <Button
                    variant="tinted"
                    onPress={() => {
                      const undo = cancelReminder(chosen.id);
                      tick();
                      toast.show({ message: "Reminder cancelled", action: { label: "Undo", onPress: undo } });
                    }}
                  >
                    Cancel reminder
                  </Button>
                </>
              ) : permission === "denied" ? (
                <Text className="text-[16px] text-muted-foreground">
                  {Platform.OS === "web"
                    ? "Reminders are available once GridSense is installed on your phone."
                    : "Reminders need notifications, which are off for GridSense. Turn them on in your phone's settings to be told when the window starts."}
                </Text>
              ) : (
                <Button className="min-h-[52px]" onPress={remind}>{`Remind me at ${clock(best.start)}`}</Button>
              )}
            </View>
          ) : null}

          {best ? (
            <View className={short ? "px-margin pt-inline" : "px-margin pt-stack"}>
              <Button
                variant="ghost"
                onPress={() => {
                  void shareText(sharePlanText(chosen, area.regionName, best, nowMs)).then((shared) => {
                    if (!shared) toast.show({ message: "Sharing isn't available on this device" });
                  });
                }}
              >
                Share this time
              </Button>
            </View>
          ) : null}

          {others.length > 0 ? (
            <>
              <Text className="px-margin pb-stack pt-group font-semi text-[20px]">{reminderSet ? "Other reminders" : "Reminders"}</Text>
              <View className="px-margin">
                {others.map((r, i) => (
                  <View key={r.id} className={`min-h-[56px] flex-row items-center gap-item ${i > 0 ? "border-t-hairline border-border" : ""}`}>
                    <SymbolView {...symbolProps("bell.fill", { android: "notifications" })} size={18} tintColor={c.primary} />
                    <View className="flex-1 py-stack">
                      <Text className="text-[17px]">{r.applianceName}</Text>
                      <Text className="text-[16px] text-muted-foreground">{`${dayWord(r.at, nowMs)} at ${clock(r.at)}`}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Cancel the reminder for ${r.applianceName}`}
                      onPress={() => {
                        const undo = cancelReminder(r.id);
                        tick();
                        toast.show({ message: "Reminder cancelled", action: { label: "Undo", onPress: undo } });
                      }}
                      className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
                    >
                      <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <Text className="px-margin pb-stack pt-group font-semi text-[20px]">What are you running?</Text>
          <View className="px-margin">
            {[...APPLIANCES, { id: CUSTOM_ID, name: "Custom length", halfHours: planChoice(CUSTOM_ID, customHalfHours).halfHours }].map((a, i) => {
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
                    <Text className="text-[16px] text-muted-foreground">{durationLabel(a.halfHours)}</Text>
                  </Pressable>
                </View>
              );
            })}
            {chosen.id === CUSTOM_ID ? (
              <View className="border-t-hairline border-border py-item">
                <Stepper
                  label="Run length"
                  value={chosen.halfHours}
                  min={CUSTOM_MIN}
                  max={CUSTOM_MAX}
                  onChange={setCustomHalfHours}
                  format={durationLabel}
                />
              </View>
            ) : null}
          </View>

          <Text className="px-margin pb-stack pt-group font-semi text-[20px]">Finish by</Text>
          <View className="gap-stack px-margin">
            <Toggle
              label="Set a finish time"
              detail="Only suggest runs that are over by then"
              value={!!finishBy}
              onChange={(on) => setFinishBy(on ? "07:00" : null)}
            />
            {finishBy ? (
              <DateField
                label="Finished by"
                mode="time"
                value={finishDate}
                onChange={(d) => setFinishBy(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`)}
              />
            ) : null}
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
