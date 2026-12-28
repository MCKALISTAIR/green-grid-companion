# Architecture rules

- File routes under src/routes own matching; existing UI navigation goes through src/lib/router-compat to preserve its calling conventions.
- The root uses ClientOnly and BootGate for device-dependent app rendering; its static first screen keeps SSR safe while startup hydrates storage and validates OAuth returns before navigation.
- RouteMetadata under the TanStack router owns canonical and og:url through Helmet; the root head omits these identities so secondary routes cannot inherit the homepage address.
- AnimatedOutlet keys frozen page layers by the resolved route-match ID, not the URL, because navigation can update the URL before the new match is ready.
- QueryClient is created per router/request; browser-only persistence retains the existing cache key and version buster to avoid SSR cache leaks.
- Tailwind v4 utilities map to the existing HSL triplet tokens in src/styles/tokens.css; preserve the channel shape because scene art reads hsl(var(...)) directly.
- src/styles.css is only the Tailwind entry: package @imports, then src/styles/*.css in cascade order, with overrides.css last because its later design passes must win ties.
- public/sw.js is the same-URL retirement worker for the old Workbox cache; never register it from new clients because it would cause repeat reloads.
- Keep the existing Cloud function URLs: scheduled jobs, the installed iOS shell and the Mac companion depend on them.
- TestRouter provides isolated TanStack memory routes; await the first page control in tests because router loading is asynchronous.

- Product-tour replay hands off through a session-scoped pending flag and Home navigation state; Home starts the queued tour only after a real reading renders, so Settings unmounting cannot discard replay.
- Home scene fact bubbles portal into the scene container above the HUD; other embeds retain local positioning, so readable facts do not compete with gauge text.
- Bottom dock geometry and mobile content clearance share CSS tokens; AppLayout owns page clearance except Home, which applies the same inset inside its sheet, so scroll ends clear the dock and iOS safe area without double padding.
- Alert validation is shared between device preferences and subscription requests to prevent range drift.
- Footprint selection and aggregation use pure UK-calendar helpers so chart buckets and summary comparisons cover identical records.
- Charging savings require continuous usable intensity coverage and overlap weighting; historical cached figures are not evidence of coverage.
- Fossil-free annual claims require complete explicit UK-day evidence, including clock-change slot counts.
- Daily outlook windows use a shared pure continuity check so gaps and overlapping slots cannot inflate their duration.
- Planner normalizes custom durations to its half-hour engine before optimization and savings so one duration drives both.
- The phone app lives in expo/ and reads data only through zod-declared operations under src/routes/api/public/, called via the generated expo/lib/api.gen.ts, because installed builds keep the contract they shipped with.
- Phone grid operations reuse src/lib/carbonApi through src/lib/grid-phone.server.ts so the website and the phone app agree on readings.
- Phone reminders and clean-power alerts are local notifications planned on the phone from the forecast by pure helpers in expo/lib/grid.ts, because the phone app has no accounts or push delivery.
- Phone location goes only through expo/lib/location.ts (guards the native module, rounds the position) and the findGridArea operation; the server never logs or stores a position.
- A phone updated from 1.6.0 sends 1.6.0's saved push token to stopOldAppPush until it succeeds; the server deletes that iPhone's push_subscriptions row with the service-role client and never logs the token, so the server's daily outlook cannot double the phone's own.
