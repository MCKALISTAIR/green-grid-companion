import { router } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AreaEntry } from "@/components/grid/AreaEntry";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { setWelcomed } from "@/lib/store";
import { space } from "@/lib/theme";

/** First launch only: one question, where you use power, then straight to the reading. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const start = () => {
    setWelcomed();
    router.replace("/");
  };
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
            GridSense shows how clean the electricity is in your part of Great Britain, and when it will be cleanest.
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
