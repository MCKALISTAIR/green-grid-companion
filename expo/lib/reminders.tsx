// One reminder at the start of the planned window, kept in step with what the Plan screen saved.
import { defineNotifications } from "@/lib/os/notifications";

import { clock } from "./grid";
import { useSaved } from "./store";

export const reminders = defineNotifications({
  window: { label: "Clean power reminders", interruption: "active" },
});

/** Mounted once in the root layout: the phone's pending reminder always equals the saved one. */
export function ReminderSync() {
  const { reminder } = useSaved();
  const due = reminder && Date.parse(reminder.at) > Date.now() ? reminder : null;
  reminders.useSchedule(
    due
      ? [
          {
            id: "window",
            kind: "window",
            title: `Cleanest power starts now, ${clock(due.at)}`,
            body: `Time to start the ${due.applianceName.toLowerCase()}.`,
            at: new Date(due.at),
          },
        ]
      : [],
  );
  return null;
}
