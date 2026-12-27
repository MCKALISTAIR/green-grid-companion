// Keeps the saved clean-power alert and daily outlook times in step with the newest forecast for the area on show.
import { useEffect } from "react";

import { cleanAlerts, dailyOutlooks, type Slot } from "./grid";
import { setAlertPlan, setOutlookPlan, useSaved, type Area } from "./store";

/** `stamp` changes whenever a new forecast arrives. */
export function useCleanAlertPlan(slots: readonly Slot[], area: Area, stamp: number | undefined) {
  const { cleanAlerts: on, alertBelow, outlookAt } = useSaved();
  const first = slots[0]?.from ?? "";
  useEffect(() => {
    if (!on || slots.length === 0) return;
    setAlertPlan(cleanAlerts(slots, Date.now(), alertBelow).map((spell) => ({ ...spell, regionId: area.regionId, regionName: area.regionName })));
    // `slots` is rebuilt every render; its first slot, length and the forecast's arrival time say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, alertBelow, first, slots.length, stamp, area.regionId, area.regionName]);
  useEffect(() => {
    if (!outlookAt || slots.length === 0) return;
    setOutlookPlan(dailyOutlooks(slots, Date.now(), outlookAt).map((o) => ({ ...o, regionId: area.regionId, regionName: area.regionName })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outlookAt, first, slots.length, stamp, area.regionId, area.regionName]);
}
