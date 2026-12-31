import { ScrollView, Text, View } from "react-native";

import { clock, toBand, type Slot } from "@/lib/grid";
import { bandColors, fonts, space, useThemeColors } from "@/lib/theme";

const BAR = 8;
const GAP = 3;
const HEIGHT = 96;
const COMPACT_HEIGHT = 44;
const MIN = 6;

interface TapeProps {
  /** Half-hour slots, oldest first. */
  slots: readonly Slot[];
  /** A run of slots to pick out; the rest are dimmed. */
  highlight?: { startIndex: number; halfHours: number } | undefined;
  accessibilityLabel: string;
  /** Shorter bars on a short screen, so the content under the tape stays above the tab bar. */
  compact?: boolean;
}

/** The half-hour tape: one bar per half hour, coloured by carbon band. It runs off the right edge and scrolls. */
export function Tape({ slots, highlight, accessibilityLabel, compact = false }: TapeProps) {
  const c = useThemeColors();
  const top = Math.max(150, ...slots.map((s) => s.intensity));
  const width = slots.length * (BAR + GAP);
  const height = compact ? COMPACT_HEIGHT : HEIGHT;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={{ paddingHorizontal: space.margin }}
    >
      <View style={{ width }}>
        <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: GAP }}>
          {slots.map((s, i) => {
            const on = !highlight || (i >= highlight.startIndex && i < highlight.startIndex + highlight.halfHours);
            return (
              <View
                key={s.from}
                style={{
                  width: BAR,
                  height: MIN + (Math.max(0, s.intensity) / top) * (height - MIN),
                  borderRadius: BAR / 2,
                  backgroundColor: bandColors[toBand(s.band)].fill,
                  opacity: on ? 1 : 0.28,
                }}
              />
            );
          })}
        </View>
        <View style={{ height: 22, marginTop: space.stack }}>
          {slots.map((s, i) => {
            const d = new Date(s.from);
            if (d.getMinutes() !== 0 || d.getHours() % 3 !== 0) return null;
            return (
              <Text
                key={s.from}
                style={{ position: "absolute", left: i * (BAR + GAP), width: 48, fontFamily: fonts.medium, fontSize: 13, color: c.mutedForeground, fontVariant: ["tabular-nums"] }}
              >
                {clock(s.from)}
              </Text>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

/** The tape's shape while the forecast loads. */
export function TapeSkeleton() {
  return (
    <View className="mx-margin flex-row items-end gap-[3px]" style={{ height: HEIGHT + 30 }}>
      {Array.from({ length: 30 }, (_, i) => (
        <View key={i} className="rounded-full bg-muted" style={{ width: BAR, height: 24 + ((i * 37) % 48), marginBottom: 30 }} />
      ))}
    </View>
  );
}
