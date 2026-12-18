import * as WebBrowser from "expo-web-browser";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, getAppLinks, getGridNow } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { GB_AREA, setArea, useSaved } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useGridData } from "@/lib/useGridData";
import { useScreenInsets } from "@/lib/useScreenInsets";

const OUTWARD = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})?$/;

export default function SettingsScreen() {
  const c = useThemeColors();
  const insets = useScreenInsets();
  const toast = useToast();
  const { area } = useSaved();
  const [postcode, setPostcode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const links = useGridData("links", () => getAppLinks());

  const submit = async () => {
    // Taken as typed: any case, with or without the space.
    const clean = postcode.toUpperCase().replace(/\s+/g, "");
    const match = OUTWARD.exec(clean);
    if (/^BT\d/.test(clean)) return setProblem("GridSense covers Great Britain only, so Northern Ireland postcodes can't be used.");
    if (!match?.[1]) return setProblem("Enter a GB postcode, such as EH1 or SW1A 1AA.");
    setProblem(null);
    setBusy(true);
    try {
      const reading = await getGridNow({ postcode: match[1] });
      const previous = area;
      setArea({ regionId: reading.regionId, regionName: reading.regionName, postcode: match[1] });
      setPostcode("");
      success();
      toast.show({ message: `Area set to ${reading.regionName}`, action: { label: "Undo", onPress: () => setArea(previous) } });
    } catch (error) {
      setProblem(
        error instanceof ApiError && (error.status === 400 || error.status === 404)
          ? "No grid region was found for that postcode. Check it and try again."
          : "Couldn't look that postcode up. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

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
        contentContainerStyle={{ paddingTop: insets.top + space.inset, paddingBottom: insets.bottom + space.group }}
      >
        <View style={readable}>
          <Text className="px-margin font-display text-[34px] leading-[41px]">Settings</Text>

          <Text className="px-margin pb-stack pt-group font-bold text-[22px]">Your area</Text>
          <View className="gap-item px-margin">
            <View>
              <Text className="font-semi text-[17px]">{area.regionName}</Text>
              <Text className="text-[15px] text-muted-foreground">
                {area.postcode ? `From postcode ${area.postcode}` : area.regionId === 0 ? "The average for the whole of Great Britain" : "Chosen from the regions list"}
              </Text>
            </View>
            <Input
              value={postcode}
              onChangeText={(t) => {
                setPostcode(t);
                setProblem(null);
              }}
              placeholder="Postcode"
              accessibilityLabel="Postcode"
              autoCapitalize="characters"
              autoCorrect={false}
              textContentType="postalCode"
              autoComplete="postal-code"
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
              className="min-h-[52px] text-[17px]"
            />
            {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy || postcode.trim().length === 0, busy }}
              disabled={busy || postcode.trim().length === 0}
              onPress={() => void submit()}
              className={`min-h-[52px] flex-row items-center justify-center gap-stack rounded-control bg-primary px-4 active:opacity-80 ${postcode.trim().length === 0 ? "opacity-50" : ""}`}
            >
              {busy ? <ActivityIndicator color={c.primaryForeground} /> : null}
              <Text className="font-semi text-[17px] text-primary-foreground">{busy ? "Finding your area" : "Use this postcode"}</Text>
            </Pressable>
            {area.regionId !== 0 ? (
              <Button
                variant="tinted"
                onPress={() => {
                  const previous = area;
                  setArea(GB_AREA);
                  toast.show({ message: "Showing the Great Britain average", action: { label: "Undo", onPress: () => setArea(previous) } });
                }}
              >
                Use the Great Britain average
              </Button>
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
    </KeyboardAvoidingView>
  );
}
