// Keeps the saved clean-power alert, high-carbon warning and daily outlook times in step with the newest forecast for
// the area on show.
import { useEffect } from "react";

import { cleanAlerts, dailyOutlooks, highWarnings, type Slot } from "./grid";
import { setAlertPlan, setOutlookPlan, setWarningPlan, useSaved, type Area } from "./store";

/** `stamp` changes whenever a new forecast arrives. */
export function useCleanAlertPlan(slots: readonly Slot[], area: Area, stamp: number | undefined) {
  const { cleanAlerts: on, alertBelow, highCarbonWarnings, warnAbove, outlookAt } = useSaved();
  const first = slots[0]?.from ?? "";
  useEffect(() => {
    if (!on || slots.length === 0) return;
    setAlertPlan(cleanAlerts(slots, Date.now(), alertBelow).map((spell) => ({ ...spell, regionId: area.regionId, regionName: area.regionName })));
    // `slots` is rebuilt every render; its first slot, length and the forecast's arrival time say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, alertBelow, first, slots.length, stamp, area.regionId, area.regionName]);
  useEffect(() => {
    if (!highCarbonWarnings || slots.length === 0) return;
    setWarningPlan(
      highWarnings(slots, Date.now(), warnAbove).map((spell) => ({ ...spell, above: warnAbove, regionId: area.regionId, regionName: area.regionName })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highCarbonWarnings, warnAbove, first, slots.length, stamp, area.regionId, area.regionName]);
  useEffect(() => {
    if (!outlookAt || slots.length === 0) return;
    setOutlookPlan(dailyOutlooks(slots, Date.now(), outlookAt).map((o) => ({ ...o, regionId: area.regionId, regionName: area.regionName })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outlookAt, first, slots.length, stamp, area.regionId, area.regionName]);
}
