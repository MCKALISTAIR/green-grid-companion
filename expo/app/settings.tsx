import { Redirect, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { AreaEntry } from "@/components/grid/AreaEntry";
import { PlaceRows } from "@/components/grid/PlaceRows";
import { DateField, Stepper, Toggle, useNow } from "@/components/native";
import { PermissionPrimer } from "@/components/os/PermissionPrimer";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getAppLinks } from "@/lib/api.gen";
import {
  ALERT_BELOW_MAX,
  ALERT_BELOW_MIN,
  ALERT_BELOW_STEP,
  clock,
  dayInSentence,
  WARN_ABOVE_MAX,
  WARN_ABOVE_MIN,
  WARN_ABOVE_START,
  WARN_ABOVE_STEP,
} from "@/lib/grid";
import { settingsFirstRunPending, settingsFirstRunRedirect } from "@/lib/firstRun";
import { readable, useShortScreen } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { useNotificationPermission } from "@/lib/os/notifications";
import { setAlertBelow, setCleanAlerts, setHighCarbonWarnings, setOutlookAt, setWarnAbove, useSaved, useSavedReady } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

/** Which switch asked for notifications, so the one the person turned on is the one that comes on. */
type Priming = "alerts" | "warnings" | "outlook";

const PRIMERS: Record<Priming, { title: string; body: string }> = {
  alerts: {
    title: "A nudge when the power turns clean",
    body: "GridSense will tell you when a low-carbon spell starts in your area. At most once a day, and never at night.",
  },
  warnings: {
    title: "A warning when carbon runs high",
    body: "GridSense will tell you when a high-carbon spell starts in your area, so heavy loads can wait. At most once a day, and never at night.",
  },
  outlook: {
    title: "The day's cleanest hour, each morning",
    body: "GridSense will send one notification a day, at the time you choose, naming the cleanest hour ahead.",
  },
};

function switchOn(which: Priming) {
  if (which === "alerts") setCleanAlerts(true);
  else if (which === "warnings") setHighCarbonWarnings(true);
  else setOutlookAt("08:00");
}

export default function SettingsScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const short = useShortScreen();
  const ready = useSavedReady();
  const { welcomed, area, cleanAlerts, alertBelow, alertPlan, highCarbonWarnings, warnAbove, warningPlan, outlookAt, outlookPlan } = useSaved();
  const notifications = useNotificationPermission();
  const nowMs = useNow("minute").getTime();
  const [priming, setPriming] = useState<Priming | null>(null);
  const links = useGridData("links", () => getAppLinks());

  const alertsOn = cleanAlerts && notifications.allowed;
  const nextAlert = alertPlan.find((a) => a.regionId === area.regionId && Date.parse(a.at) > nowMs);
  const warningsOn = highCarbonWarnings && notifications.allowed;
  const nextWarning = warningPlan.find((w) => w.regionId === area.regionId && Date.parse(w.at) > nowMs);
  const outlookOn = outlookAt !== null && notifications.allowed;
  const nextOutlook = outlookPlan.find((o) => o.regionId === area.regionId && Date.parse(o.at) > nowMs);
  const outlookDate = new Date(nowMs);
  if (outlookAt) outlookDate.setHours(Number(outlookAt.slice(0, 2)), Number(outlookAt.slice(3, 5)), 0, 0);
  const turnOn = (which: Priming) => {
    if (notifications.allowed) switchOn(which);
    else setPriming(which);
  };

  const rows = [
    { label: "Help", url: links.data?.help },
    { label: "Privacy policy", url: links.data?.privacy },
    { label: "Terms", url: links.data?.terms },
  ];

  // Settings left the tabs, so it repeats the tabs' first-run check.
  if (settingsFirstRunPending(ready)) return null;
  const firstRun = settingsFirstRunRedirect(ready, welcomed);
  if (firstRun) return <Redirect href={firstRun} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + (short ? space.inline : space.inset),
          paddingBottom: insets.bottom + space.group,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <View style={readable}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            className="mx-margin min-h-[44px] min-w-[44px] flex-row items-center gap-inline self-start active:opacity-70"
          >
            <SymbolView {...symbolProps("chevron.left")} size={18} tintColor={c.primary} />
            <Text className="text-[17px] text-primary">Back</Text>
          </Pressable>
          <Text className="px-margin font-semi text-[28px] leading-[34px]">Settings</Text>

          <Text className="px-margin pb-stack pt-group font-semi text-[20px]">Your places</Text>
          <View className="px-margin">
            <PlaceRows editable compact={short} />
          </View>

          <Text className={`px-margin pb-item pt-group font-semi text-[20px]`}>Add a place</Text>
          <View className="px-margin">
            <AreaEntry />
          </View>

          <Text className={`px-margin pb-stack pt-group font-semi text-[20px]`}>Alerts</Text>
          <View className="gap-stack px-margin">
            <Toggle
              label="Clean power alerts"
              detail={
                alertBelow === null
                  ? `A notification when a low-carbon spell starts in ${area.regionName}`
                  : `A notification when ${area.regionName} drops below ${alertBelow} gCO₂/kWh`
              }
              value={alertsOn}
              disabled={notifications.state === "denied"}
              onChange={(on) => (on ? turnOn("alerts") : setCleanAlerts(false))}
            />
            {alertsOn ? (
              <>
                <Text className="text-[16px] text-muted-foreground">
                  {nextAlert
                    ? `Next alert: ${dayInSentence(nextAlert.at, nowMs)} at ${clock(nextAlert.at)}. `
                    : alertBelow === null
                      ? "No low-carbon spell is in the two-day forecast yet. "
                      : `Nothing below ${alertBelow} g is in the two-day forecast yet. `}
                  At most one a day, never between 22:00 and 07:00, from the forecast as it was when you last opened GridSense.
                </Text>
                <Toggle
                  label="Set my own level"
                  detail="Otherwise alerts follow the low and very low carbon bands"
                  value={alertBelow !== null}
                  onChange={(on) => setAlertBelow(on ? ALERT_BELOW_MAX : null)}
                />
                {alertBelow !== null ? (
                  <Stepper
                    label="Alert below"
                    value={alertBelow}
                    min={ALERT_BELOW_MIN}
                    max={ALERT_BELOW_MAX}
                    step={ALERT_BELOW_STEP}
                    onChange={setAlertBelow}
                    format={(g) => `${g} g`}
                  />
                ) : null}
              </>
            ) : null}
            <Toggle
              label="High carbon warnings"
              detail={
                warnAbove === null
                  ? `A notification when a high-carbon spell starts in ${area.regionName}`
                  : `A notification when ${area.regionName} rises above ${warnAbove} gCO₂/kWh`
              }
              value={warningsOn}
              disabled={notifications.state === "denied"}
              onChange={(on) => (on ? turnOn("warnings") : setHighCarbonWarnings(false))}
            />
            {warningsOn ? (
              <>
                <Text className="text-[16px] text-muted-foreground">
                  {nextWarning
                    ? `Next warning: ${dayInSentence(nextWarning.at, nowMs)} at ${clock(nextWarning.at)}. `
                    : warnAbove === null
                      ? "No high-carbon spell is in the two-day forecast yet. "
                      : `Nothing over ${warnAbove} g is in the two-day forecast yet. `}
                  At most one a day, never between 22:00 and 07:00, from the forecast as it was when you last opened GridSense.
                </Text>
                <Toggle
                  label="Set my own warning level"
                  detail="Otherwise warnings follow the high and very high carbon bands"
                  value={warnAbove !== null}
                  onChange={(on) => setWarnAbove(on ? WARN_ABOVE_START : null)}
                />
                {warnAbove !== null ? (
                  <Stepper
                    label="Warn above"
                    value={warnAbove}
                    min={WARN_ABOVE_MIN}
                    max={WARN_ABOVE_MAX}
                    step={WARN_ABOVE_STEP}
                    onChange={setWarnAbove}
                    format={(g) => `${g} g`}
                  />
                ) : null}
              </>
            ) : null}
            <Toggle
              label="Daily outlook"
              detail={`Once a day, the cleanest hour still to come in ${area.regionName}`}
              value={outlookOn}
              disabled={notifications.state === "denied"}
              onChange={(on) => (on ? turnOn("outlook") : setOutlookAt(null))}
            />
            {outlookOn ? (
              <>
                <DateField
                  label="Send at"
                  mode="time"
                  value={outlookDate}
                  onChange={(d) => setOutlookAt(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`)}
                />
                <Text className="text-[16px] text-muted-foreground">
                  {nextOutlook
                    ? `Next outlook: ${dayInSentence(nextOutlook.at, nowMs)} at ${clock(nextOutlook.at)}. `
                    : "The forecast doesn't reach the next outlook yet. "}
                  Each one comes from the forecast as it was when you last opened GridSense, so open it every day or two to keep them coming.
                </Text>
              </>
            ) : null}
            {notifications.state === "denied" ? (
              Platform.OS === "web" ? (
                <Text className="text-[16px] text-muted-foreground">Alerts are available once GridSense is installed on your phone.</Text>
              ) : (
                <>
                  <Text className="text-[16px] text-muted-foreground">
                    Notifications are off for GridSense. Turn them on in your phone's settings to get alerts.
                  </Text>
                  <Button variant="tinted" onPress={() => void notifications.openSettings()}>
                    Open settings
                  </Button>
                </>
              )
            ) : null}
          </View>

          <Text className="px-margin pb-stack pt-group font-semi text-[20px]">About</Text>
          <View className="px-margin">
            {rows.map((row) => (
              <View key={row.label} className="border-b-hairline border-border">
                <Pressable
                  accessibilityRole="link"
                  accessibilityState={{ disabled: !row.url }}
                  disabled={!row.url}
                  onPress={() => {
                    if (row.url) void WebBrowser.openBrowserAsync(row.url);
                  }}
                  className={`min-h-[52px] flex-row items-center active:opacity-60 ${row.url ? "" : "opacity-50"}`}
                >
                  <Text className="flex-1 text-[17px]">{row.label}</Text>
                  <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                </Pressable>
              </View>
            ))}
            <View className="min-h-[52px] flex-row items-center">
              <Text className="flex-1 text-[17px]">Version</Text>
              <Text className="text-[17px] text-muted-foreground">{appVersion()}</Text>
            </View>
            {links.failed && !links.data ? (
              <Text className="pt-stack text-[16px] text-muted-foreground">Help and policy pages can't be opened while the app is offline.</Text>
            ) : null}
            <Text className="pt-inset text-[13px] text-muted-foreground">
              Carbon intensity data from the National Energy System Operator's Carbon Intensity API.
            </Text>
          </View>
        </View>
      </ScrollView>

      <PermissionPrimer
        open={priming !== null}
        symbol="bell.badge"
        title={PRIMERS[priming ?? "alerts"].title}
        body={PRIMERS[priming ?? "alerts"].body}
        onClose={() => setPriming(null)}
        onContinue={() => {
          const which = priming;
          void notifications.ask().then((allowed) => {
            if (allowed && which) switchOn(which);
          });
        }}
      />
    </KeyboardAvoidingView>
  );
}
