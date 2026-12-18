import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The one list both tab layouts map over.
export const TABS: { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: AndroidSymbol }[] = [
  { name: "index", title: "Now", sf: { default: "bolt", selected: "bolt.fill" }, md: "bolt" },
  { name: "plan", title: "Plan", sf: { default: "clock", selected: "clock.fill" }, md: "schedule" },
  { name: "regions", title: "Regions", sf: { default: "map", selected: "map.fill" }, md: "map" },
  { name: "settings", title: "Settings", sf: { default: "gearshape", selected: "gearshape.fill" }, md: "settings" },
];
