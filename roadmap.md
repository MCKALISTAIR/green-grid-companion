# Visual QA polish

# SEO findings

- [x] Verify existing Planner/Rank H1s and correct sequential section headings.
- [x] Make canonical and Open Graph addresses follow the current route; verify direct entry without publishing (Planner, Rank and a guide; four regression tests passed).

# Logic consistency audit

- [x] Revalidate the earlier audit and distinguish proven bugs from differing definitions.
- [x] Record zero-floor savings and 0–100 limits for both alert types.
- [x] Apply the requested confirmed corrections without changing the design or live data.
- [x] Implement accounting, coverage, timing and selected-period corrections with regression tests; full suite passes.
- [x] Check signed-in Settings and Plan; no deployment or live-data repairs performed.
- [ ] Verify linked Footprint and actual report/charging delivery end-to-end: blocked by unavailable linked meter readings and separate deployment approval.
- [ ] Diagnose the historical July sync cutoff: blocked by unavailable incident logs; do not call Octopus with a user's key.

- [x] Correct Settings tour hand-off to Home/Intensity and safe-area toasts.
- [x] Fix scene hit areas, HUD contrast and wide haze.
- [x] Fix demand card wrapping and information buttons.
- [x] Fix map bubble contrast, southern spacing and label clearance.
- [x] Polish Settings, onboarding, History, privacy and view-tab targets; protect scroll-end clearance.
- [x] Confirm existing History autoscaling and run focused tests plus mobile/desktop visual checks.
- [x] List changed files; do not publish.

# B1 bottom navigation clearance

- [x] Share dock dimensions, safe area and content inset across Home and page chrome.
- [x] Verify all Home views and Settings/Plan/History scroll ends with a simulated iOS home indicator (12 browser checks passed at 0px/34px; linked Footprint metrics not available in the guest session).
- [x] Confirm mobile and desktop appearance; do not publish. Added a persistent Playwright regression; its JS runner lacks the matching browser here, so equivalent checks ran with the available Python browser.

# Upgrade for the phone app

- [x] Upgrade the web app foundation while preserving screens, styling, startup and Cloud services.
- [x] Adapt tests and check build, strict types, all routes, mobile/desktop navigation and hydration.
- [x] Add the Expo phone app: Now, Plan, Regions and Settings, with a region detail screen, reading live grid data through the public operations.
- [ ] Phone app in Quick view: its backend address answered 404 for the new operations during this turn; recheck after the turn's changes sync.
- [ ] Phone app follow-ups: sign-in, alert thresholds, linked meter status, update-screen colours; each awaits the user's go-ahead.
- [ ] TestFlight: 2.0.0 ships as an update to the live App Store app, GridSense: Carbon Tracking (1.0, released 26 Dec 2026, Apple ID 6849153206), under com.getgridsense.app. Keep that identifier: Apple treats a different one as a separate app, so 1.0 would stop getting updates. Phone app version set to 2.0.0. Awaits creating version 2.0.0 in App Store Connect and uploading the build. The older Capacitor app (1.6.0, com.greengrid.companion) is not publicly listed in the UK as of 29 Dec 2026; check App Store Connect for whether anyone still has it, because they would not get 2.0.0 as an update.
- [ ] Publish the upgraded web app: awaits the user's preview review and publish decision.

# Phone app usability round (22 Dec 2026)

- [x] 1. First-launch area prompt
- [x] 2. Use my location (needs a new app build for the permission)
- [x] 3. Several saved places with a quick switch on Now
- [x] 4. More than one reminder
- [x] 5. Custom run length and finish-by time on Plan
- [x] 6. Cleanest hour ahead on the Now reading
- [x] 7. Clean power alerts (planned on the phone from the forecast)
- [x] 8. Share a reading or a planned time
- [x] 9. Home Screen shortcuts
- [x] 10. Your area pinned on Regions
- [x] Checked on the iPhone simulator (23 Dec): first-launch prompt, location, places sheet, setting several reminders, clean power alerts switch, share sheet, Regions pin. Fixed lowercase weekdays and the cut-off reminder explainer.
- [ ] Still unseen on a device: a reminder or clean power alert actually arriving, the press-and-hold shortcuts menu, and the app's own location prompt wording (the simulator shell shows a generic one). Needs the user's TestFlight build.
- [ ] Publish the website again so the installed app can reach the location lookup and the corrected postcode answers: the user's decision.
