import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { useSaved, useSavedReady } from "@/lib/store";
import { TABS } from "@/lib/tabs";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const tabs = usePlatformTabsOptions();
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const ready = useSavedReady();
  const { welcomed } = useSaved();
  // First launch asks one question, where you use power, before the tabs open.
  if (!ready) return null;
  if (!welcomed) return <Redirect href="/welcome" />;
  return (
    <NativeTabs {...tabs} tintColor={c.primary} indicatorColor={dark ? "#1f3d33" : "#d5eae1"} labelVisibilityMode="labeled">
      {TABS.map((tab) => (
        // Now runs its band colour under the status bar, so it pads itself.
        <NativeTabs.Trigger key={tab.name} name={tab.name} disableAutomaticContentInsets={tab.name === "index"}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
