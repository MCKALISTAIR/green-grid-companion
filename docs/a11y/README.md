# Accessibility audit reports

This folder contains **dated, machine-generated** accessibility audit reports
produced by `scripts/a11y-audit.ts` (axe-core + Playwright).

## Run an audit

```bash
VITE_ENABLE_DEV_ROUTES=true bun run build
bunx playwright install chromium   # one-off, downloads the browser
(cd .output && npx -y 'wrangler@^4.177.0' dev -c server/wrangler.json --port 8787) &   # serves the built Worker
BASE_URL=http://127.0.0.1:8787 bun scripts/a11y-audit.ts
```

Without `BASE_URL` the script boots `vite preview`, which can't serve the
TanStack Start / Nitro build, so give it the running Worker. It walks the routes listed in the script with
axe-core (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`), and writes
`docs/a11y/YYYY-MM-DD.md`.

To audit the deployed site instead of the local build:

```bash
BASE_URL=https://gridsense-app.lovable.app bun scripts/a11y-audit.ts
```

## CI

The audit runs in the `Browser checks` job in `.github/workflows/ci.yml`. It
executes this script against a build with dev routes enabled (so
`/__design-system` is included), served by `wrangler dev` because `vite preview`
can't serve the TanStack Start / Nitro build, and uploads the dated Markdown
report as a workflow artifact (`a11y-report-YYYY-MM-DD`).

The job runs on pull requests and on direct pushes to main, alongside the layout
guard, which shares its build. Findings don't fail the job; download the report
from the run's artifacts. It can also be started by hand (**Actions → CI → Run
workflow**).

## What automated tooling does and doesn't catch

Axe-core finds roughly **30–40%** of WCAG issues — programmatic checks like
missing alt text, contrast on static colours, ARIA misuse and label
associations. It does **not** verify:

- screen-reader narration quality
- keyboard navigation order and trap-freedom
- contrast over dynamic gradients (covered separately in
  `/__design-system → Scene contrast`)
- cognitive / content clarity

Treat each report as a **floor**, not a ceiling. Manual VoiceOver / NVDA
walkthroughs are documented separately when performed.
