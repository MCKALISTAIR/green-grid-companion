import { router } from "expo-router";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PlaceRows } from "@/components/grid/PlaceRows";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** The quick switch from the Now screen: pick a saved place, or go and add one. */
export default function PlacesScreen() {
  const insets = useSafeAreaInsets();
  // An iPhone sheet starts below the status bar by itself; a full-screen modal elsewhere does not.
  const top = Platform.OS === "ios" ? space.group : insets.top + space.inset;
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingTop: top,
        paddingBottom: insets.bottom + space.group,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View style={readable} className="px-margin">
        <View className="flex-row items-center pb-item">
          <Text className="flex-1 font-display text-[28px] leading-[34px]">Your places</Text>
          <Button variant="ghost" onPress={() => router.back()}>
            Done
          </Button>
        </View>
        <PlaceRows onPicked={() => router.back()} />
        <View className="pt-group">
          <Button
            variant="tinted"
            className="min-h-[52px]"
            onPress={() => {
              router.back();
              router.navigate("/settings");
            }}
          >
            Add a place
          </Button>
        </View>
      </View>
    </ScrollView>
  );
}
