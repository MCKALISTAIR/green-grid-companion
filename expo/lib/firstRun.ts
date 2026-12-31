/** Settings is no longer a tab, so it repeats the tabs' first-run check. */
export function settingsFirstRunRedirect(ready: boolean, welcomed: boolean): "/welcome" | null {
  if (!ready) return null;
  return welcomed ? null : "/welcome";
}

export function settingsFirstRunPending(ready: boolean): boolean {
  return !ready;
}
