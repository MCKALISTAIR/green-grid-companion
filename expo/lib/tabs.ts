import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The one list both tab layouts map over. Settings is not a tab: it opens from the profile button.
export const TABS: { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: AndroidSymbol }[] = [
  { name: "index", title: "Now", sf: { default: "bolt", selected: "bolt.fill" }, md: "bolt" },
  { name: "plan", title: "Plan", sf: { default: "clock", selected: "clock.fill" }, md: "schedule" },
  { name: "regions", title: "Regions", sf: { default: "map", selected: "map.fill" }, md: "map" },
];
