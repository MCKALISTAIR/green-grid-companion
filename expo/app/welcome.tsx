import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AreaEntry } from "@/components/grid/AreaEntry";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { setWelcomed } from "@/lib/store";
import { space, useThemeColors } from "@/lib/theme";
import { bringAcross, cancelOldAppNotifications, legacyOnPhone } from "@/lib/upgrade";

/**
 * First launch only: one question, where you use power, then straight to the reading. Someone updating from 1.6.0 is
 * not asked: their places come across, and the question is the fallback if none can be looked up.
 */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const [legacy] = useState(legacyOnPhone);
  const [bringing, setBringing] = useState(legacy !== null && (legacy.postcodes.length > 0 || legacy.national));
  const [missed, setMissed] = useState(false);
  const start = () => {
    setWelcomed();
    router.replace("/");
  };

  useEffect(() => {
    void cancelOldAppNotifications();
    if (!legacy) return;
    let live = true;
    void bringAcross(legacy).then((placed) => {
      if (!live) return;
      if (placed) {
        toast.show({ message: "Your places came across from the last version" });
        start();
      } else {
        setBringing(false);
        setMissed(legacy.postcodes.length > 0);
      }
    });
    return () => {
      live = false;
    };
    // Runs once: what 1.6.0 left is read on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (bringing) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin" accessibilityLiveRegion="polite">
        <ActivityIndicator color={c.mutedForeground} />
        <Text className="text-center text-[17px] text-muted-foreground">Bringing your places across from the last version</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + space.pause,
          paddingBottom: insets.bottom + space.group,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <View style={readable} className="px-margin">
          <Text className="font-display text-[34px] leading-[41px]">Where do you use power?</Text>
          <Text className="pb-group pt-stack text-[17px] leading-[24px] text-muted-foreground">
            {missed
              ? "Your places from the last version couldn't be looked up just now. Enter a postcode to carry on; you can add the others in Settings."
              : "GridSense shows how clean the electricity is in your part of Great Britain, and when it will be cleanest."}
          </Text>
          <AreaEntry quiet onChosen={start} />
          <View className="pt-group">
            <Button variant="ghost" className="min-h-[52px]" onPress={start}>
              Use the Great Britain average
            </Button>
            <Text className="pt-stack text-center text-[13px] text-muted-foreground">You can change this at any time in Settings.</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
