import * as WebBrowser from "expo-web-browser";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { AreaEntry } from "@/components/grid/AreaEntry";
import { PlaceRows } from "@/components/grid/PlaceRows";
import { Toggle, useNow } from "@/components/native";
import { PermissionPrimer } from "@/components/os/PermissionPrimer";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getAppLinks } from "@/lib/api.gen";
import { clock, dayInSentence } from "@/lib/grid";
import { readable } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { useNotificationPermission } from "@/lib/os/notifications";
import { setCleanAlerts, useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

export default function SettingsScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const { area, cleanAlerts, alertPlan } = useSaved();
  const notifications = useNotificationPermission();
  const nowMs = useNow("minute").getTime();
  const [priming, setPriming] = useState(false);
  const links = useGridData("links", () => getAppLinks());

  const alertsOn = cleanAlerts && notifications.allowed;
  const nextAlert = alertPlan.find((a) => a.regionId === area.regionId && Date.parse(a.at) > nowMs);

  const rows = [
    { label: "Help", url: links.data?.help },
    { label: "Privacy policy", url: links.data?.privacy },
    { label: "Terms", url: links.data?.terms },
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + space.inset,
          paddingBottom: insets.bottom + space.group,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <View style={readable}>
          <Text className="px-margin font-display text-[34px] leading-[41px]">Settings</Text>

          <Text className="px-margin pb-stack pt-group font-bold text-[22px]">Your places</Text>
          <View className="px-margin">
            <PlaceRows editable />
          </View>

          <Text className="px-margin pb-item pt-group font-bold text-[22px]">Add a place</Text>
          <View className="px-margin">
            <AreaEntry />
          </View>

          <Text className="px-margin pb-stack pt-group font-bold text-[22px]">Alerts</Text>
          <View className="gap-stack px-margin">
            <Toggle
              label="Clean power alerts"
              detail={`A notification when a low-carbon spell starts in ${area.regionName}`}
              value={alertsOn}
              disabled={notifications.state === "denied"}
              onChange={(on) => {
                if (!on) return setCleanAlerts(false);
                if (notifications.allowed) setCleanAlerts(true);
                else setPriming(true);
              }}
            />
            {notifications.state === "denied" ? (
              Platform.OS === "web" ? (
                <Text className="text-[15px] text-muted-foreground">Alerts are available once GridSense is installed on your phone.</Text>
              ) : (
                <>
                  <Text className="text-[15px] text-muted-foreground">
                    Notifications are off for GridSense. Turn them on in your phone's settings to get alerts.
                  </Text>
                  <Button variant="tinted" onPress={() => void notifications.openSettings()}>
                    Open settings
                  </Button>
                </>
              )
            ) : alertsOn ? (
              <Text className="text-[15px] text-muted-foreground">
                {nextAlert
                  ? `Next alert: ${dayInSentence(nextAlert.at, nowMs)} at ${clock(nextAlert.at)}. `
                  : "No low-carbon spell is in the two-day forecast yet. "}
                At most one a day, never between 22:00 and 07:00, from the forecast as it was when you last opened GridSense.
              </Text>
            ) : null}
          </View>

          <Text className="px-margin pb-stack pt-group font-bold text-[22px]">About</Text>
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
              <Text className="pt-stack text-[15px] text-muted-foreground">Help and policy pages can't be opened while the app is offline.</Text>
            ) : null}
            <Text className="pt-inset text-[13px] text-muted-foreground">
              Carbon intensity data from the National Energy System Operator's Carbon Intensity API.
            </Text>
          </View>
        </View>
      </ScrollView>

      <PermissionPrimer
        open={priming}
        symbol="bell.badge"
        title="A nudge when the power turns clean"
        body="GridSense will tell you when a low-carbon spell starts in your area. At most once a day, and never at night."
        onClose={() => setPriming(false)}
        onContinue={() => {
          void notifications.ask().then((allowed) => {
            if (allowed) setCleanAlerts(true);
          });
        }}
      />
    </KeyboardAvoidingView>
  );
}
