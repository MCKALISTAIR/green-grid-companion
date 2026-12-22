// The phone's pending notifications, kept in step with what is saved: one reminder per planned run, and clean-power alerts.
import { defineNotifications } from "@/lib/os/notifications";

import { bandAdvice, clock, CUSTOM_ID } from "./grid";
import { useSaved } from "./store";

export const reminders = defineNotifications({
  window: { label: "Clean power reminders", interruption: "active" },
  clean: { label: "Clean power alerts", interruption: "active" },
});

/** Mounted once in the root layout: the phone's pending notifications always equal the saved ones. */
export function ReminderSync() {
  const { reminders: saved, cleanAlerts, alertPlan, area } = useSaved();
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
  reminders.useSchedule([...windows, ...alerts]);
  return null;
}
