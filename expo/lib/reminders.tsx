// The phone's pending notifications, kept in step with what is saved: one reminder per planned run, clean-power alerts,
// high-carbon warnings and the daily outlook.
import { defineNotifications } from "@/lib/os/notifications";

import { bandAdvice, bandLabel, clock, CUSTOM_ID } from "./grid";
import { useSaved } from "./store";

export const reminders = defineNotifications({
  window: { label: "Clean power reminders", interruption: "active" },
  clean: { label: "Clean power alerts", interruption: "active" },
  high: { label: "High carbon warnings", interruption: "active" },
  outlook: { label: "Daily outlook", interruption: "passive" },
});

/** Mounted once in the root layout: the phone's pending notifications always equal the saved ones. */
export function ReminderSync() {
  const { reminders: saved, cleanAlerts, alertPlan, highCarbonWarnings, warningPlan, outlookAt, outlookPlan, area } = useSaved();
  const now = Date.now();
  const windows = saved
    .filter((r) => Date.parse(r.at) > now)
    .map((r) => ({
      id: `window.${r.id}`,
      kind: "window" as const,
      title: `Cleanest power starts now, ${clock(r.at)}`,
      body: r.id === CUSTOM_ID ? "Time to start what you planned." : `Time to start the ${r.applianceName.toLowerCase()}.`,
      at: new Date(r.at),
    }));
  // Alerts are worked out for one area; a plan for another area is never delivered under this one's name.
  const alerts = cleanAlerts
    ? alertPlan
        .filter((a) => a.regionId === area.regionId && Date.parse(a.at) > now)
        .map((a) => ({
          id: `clean.${a.at}`,
          kind: "clean" as const,
          title: `Low carbon power in ${a.regionName} until ${clock(a.until)}`,
          body: bandAdvice("low"),
          at: new Date(a.at),
        }))
    : [];
  // With their own level the spell may not reach the high band, so the title gives the level instead.
  const warnings = highCarbonWarnings
    ? warningPlan
        .filter((w) => w.regionId === area.regionId && Date.parse(w.at) > now)
        .map((w) => ({
          id: `high.${w.at}`,
          kind: "high" as const,
          title:
            w.above === null
              ? `High carbon power in ${w.regionName} until ${clock(w.until)}`
              : `Power over ${w.above} gCO₂/kWh in ${w.regionName} until ${clock(w.until)}`,
          body: bandAdvice("high"),
          at: new Date(w.at),
        }))
    : [];
  const outlooks = outlookAt
    ? outlookPlan
        .filter((o) => o.regionId === area.regionId && Date.parse(o.at) > now)
        .map((o) => ({
          id: `outlook.${o.at}`,
          kind: "outlook" as const,
          // The cleanest hour can be the one already under way when the outlook arrives.
          title: Date.parse(o.start) <= Date.parse(o.at) ? `Cleanest power today: now until ${clock(o.end)}` : `Cleanest power today: ${clock(o.start)} to ${clock(o.end)}`,
          body: `${bandLabel(o.band)} in ${o.regionName} then. ${bandAdvice(o.band)}`,
          at: new Date(o.at),
        }))
    : [];
  reminders.useSchedule([...windows, ...alerts, ...warnings, ...outlooks]);
  return null;
}
