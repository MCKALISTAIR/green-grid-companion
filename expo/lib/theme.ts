import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 12, item: 12, inset: 16, margin: 20, group: 36, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css: change a token in both places.
// The screen is the colour of the grid right now: the band colours below are the app's one loud colour.
export const palette = {
  light: {
    background: "#f1f7f9",
    foreground: "#1a232e",
    card: "#ffffff",
    cardForeground: "#1a232e",
    primary: "#177350",
    primaryForeground: "#ffffff",
    secondary: "#e2e9ed",
    secondaryForeground: "#1a232e",
    muted: "#e2e9ed",
    mutedForeground: "#52606d",
    destructive: "#b91c1c",
    destructiveForeground: "#ffffff",
    border: "#d9e2e7",
    input: "#e2e9ed",
  },
  dark: {
    background: "#131720",
    foreground: "#f2f2f2",
    card: "#1b202b",
    cardForeground: "#f2f2f2",
    primary: "#37be8c",
    primaryForeground: "#131720",
    secondary: "#262c38",
    secondaryForeground: "#f2f2f2",
    muted: "#262c38",
    mutedForeground: "#a3acb9",
    destructive: "#f87171",
    destructiveForeground: "#131720",
    border: "#2f3644",
    input: "#262c38",
  },
} as const;

// Carbon bands, as on the website. `fill` colours the half-hour bars; `deep` is a ground that carries white text.
export const bandColors = {
  "very low": { fill: "#22c36f", deep: "#137a4b" },
  low: { fill: "#8ccc33", deep: "#3f6212" },
  moderate: { fill: "#f4c025", deep: "#854d0e" },
  high: { fill: "#f47d25", deep: "#9a3412" },
  "very high": { fill: "#d92626", deep: "#b91c1c" },
} as const;

// Text on a deep band ground.
export const onBand = { ink: "#ffffff", soft: "rgba(255,255,255,0.86)" } as const;

// Plus Jakarta Sans, the website's face. One family name per weight: never pair these with a font-weight.
export const fonts = {
  body: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semi: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  display: "PlusJakartaSans_800ExtraBold",
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
