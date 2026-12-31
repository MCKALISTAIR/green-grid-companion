import { SymbolView } from "expo-symbols";
import { Pressable, useWindowDimensions, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { chooseArea, GB_AREA, removePlace, sameArea, useSaved, type Area } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

interface PlaceRowsProps {
  /** After a place is picked. */
  onPicked?: () => void;
  /** Show the remove button on saved places. */
  editable?: boolean;
  /** Tighter rows on a short screen, so the Alerts heading stays above the tab bar. */
  compact?: boolean;
}

/** The Great Britain average and every saved place; the one on show is ticked. */
export function PlaceRows({ onPicked, editable, compact = false }: PlaceRowsProps) {
  const c = useThemeColors();
  const toast = useToast();
  const { area, places } = useSaved();
  // On narrow phones the 16 pt detail would wrap "Great Britain" onto its own line, so it starts under the tick column.
  const narrow = useWindowDimensions().width < 390;
  const rows: Area[] = [GB_AREA, ...places];

  return (
    <View>
      {rows.map((place, i) => {
        const selected = sameArea(place, area);
        const detail = place.regionId === 0 ? "The average for the whole of Great Britain" : place.postcode ? `Postcode ${place.postcode}` : "Chosen from the regions list";
        return (
          <View key={`${place.regionId}.${place.postcode ?? ""}`} className={`flex-row items-center ${i > 0 ? "border-t-hairline border-border" : ""}`}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${place.regionName}. ${detail}`}
              onPress={() => {
                if (!selected) {
                  tick();
                  chooseArea(place);
                }
                onPicked?.();
              }}
              className="min-h-[60px] flex-1 flex-row items-center gap-item active:opacity-60"
            >
              <View className="w-[24px] items-center">
                {selected ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
              </View>
              <View className={compact ? "flex-1 py-inline" : "flex-1 py-stack"}>
                <Text className={selected ? "font-semi text-[17px]" : "text-[17px]"}>{place.regionName}</Text>
                <Text className="text-[16px] text-muted-foreground" style={narrow ? { marginLeft: -36 } : undefined}>
                  {detail}
                </Text>
              </View>
            </Pressable>
            {editable && place.regionId !== 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${place.regionName}${place.postcode ? `, ${place.postcode}` : ""}`}
                onPress={() => {
                  const undo = removePlace(place);
                  toast.show({ message: `${place.regionName} removed`, action: { label: "Undo", onPress: undo } });
                }}
                className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
              >
                <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
