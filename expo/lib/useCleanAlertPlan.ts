// Keeps the saved clean-power alert times in step with the newest forecast for the area on show.
import { useEffect } from "react";

import { cleanAlerts, type Slot } from "./grid";
import { setAlertPlan, useSaved, type Area } from "./store";

/** `stamp` changes whenever a new forecast arrives. */
export function useCleanAlertPlan(slots: readonly Slot[], area: Area, stamp: number | undefined) {
  const on = useSaved().cleanAlerts;
  const first = slots[0]?.from ?? "";
  useEffect(() => {
    if (!on || slots.length === 0) return;
    setAlertPlan(cleanAlerts(slots, Date.now()).map((spell) => ({ ...spell, regionId: area.regionId, regionName: area.regionName })));
    // `slots` is rebuilt every render; its first slot, length and the forecast's arrival time say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, first, slots.length, stamp, area.regionId, area.regionName]);
}
