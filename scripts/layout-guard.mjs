#!/usr/bin/env node
/**
 * Layout regression guard (CI). Builds nothing itself: serves the existing
 * production build (the Nitro Worker in .output/) with `wrangler dev`, mocks
 * every external API (scripts/layout/mock-api.mjs) and asserts:
 *   1. hero: location header, zero-carbon badge, big number and band label never
 *      intersect (zero-carbon, stale and long-region states, 5 viewports); the
 *      badge shows for a fresh 0 g reading and is hidden when stale;
 *   2. the scalloped sheet edge spans the full width with no gap at either edge;
 *      at 320x568 the compact hero must also keep the % renewable / updated row
 *      visible, clear of the text above it and of the sheet;
 *   3. key routes don't leave empty scroll space below their last content, and
 *      that content scrolls fully clear of the bottom nav;
 *   4. every bottom-nav tab page (Home, Plan, History, Rank, Settings) scrolls its
 *      last item fully above the nav, with at least TAB_MIN_CLEARANCE px to spare,
 *      at every guard viewport plus the short phones in TAB_EXTRA_VIEWPORTS.
 *
 * Usage: npm run build && node scripts/layout-guard.mjs
 *   BASE_URL=http://localhost:8080  use an already running server (dev or built)
 *   PW_CHROMIUM=/usr/bin/google-chrome  use a system Chrome instead of Playwright's
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { installMocks, seedStorage, SCENARIOS } from './layout/mock-api.mjs';
import { GUARD_VIEWPORTS, checkHero, checkSheetEdge, checkScrollSpace } from './layout/checks.mjs';

const PORT = 4183;
const DAYTIME_CLOCKS = ['2026-10-15T09:00:00', '2026-10-15T12:30:00', '2026-10-15T15:00:00'];
const HERO_STATES = [
  { scenario: 'zero-carbon', expectBadge: true },
  { scenario: 'stale', expectBadge: false },
  { scenario: 'long-region', expectBadge: true },
];
/** Short phones (iPhone SE 1st gen): compact hero must keep every line visible. */
const COMPACT_HERO_VIEWPORTS = [{ width: 320, height: 568 }];

const SCROLL_ROUTES = [
  '/history',
  '/settings',
  '/achievements',
  '/help',
  '/glossary',
  '/terms',
  '/planner',
  '/map',
  '/locations',
];

/** Every route in BottomNav. Clearance comes from --bottom-content-inset (index.css). */
const TAB_ROUTES = ['/', '/planner', '/history', '/map', '/settings'];
/** Small phones checked for tab clearance only (iPhone SE 1st gen). */
const TAB_EXTRA_VIEWPORTS = [{ width: 320, height: 568 }];
const TAB_MIN_CLEARANCE = 8;
/**
 * Nitro stamps the Worker with the build day as its compatibility date, and a
 * wrangler whose runtime predates that date refuses to start it. A plain
 * `wrangler@4` lets npx reuse whatever 4.x a machine already has (CI's only
 * supported dates up to 2026-05-03), so set a floor that older copies can't
 * meet and npx fetches a current release.
 */
const WRANGLER = 'wrangler@^4.177.0';

async function startPreview() {
  // TanStack Start builds a Cloudflare Worker into .output/ through Nitro, which
  // `vite preview` can't serve. Run it the way Nitro previews it and CI serves
  // it: `wrangler dev`, pointed at the generated config because the tracked
  // .wrangler/deploy redirect only matches a fresh build. Own process group so
  // killing it takes the whole tree (npx, wrangler, workerd) and we can exit.
  const outDir = fileURLToPath(new URL('../.output/', import.meta.url));
  if (!existsSync(`${outDir}server/wrangler.json`))
    throw new Error('No Worker build in .output/: run `npm run build` first');
  const proc = spawn(
    'npx',
    [
      '-y',
      WRANGLER,
      'dev',
      '-c',
      'server/wrangler.json',
      '--port',
      String(PORT),
      '--ip',
      '127.0.0.1',
    ],
    {
      cwd: outDir,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      detached: true,
    },
  );
  // Wrangler keeps running after its runtime fails to start, so watch for that
  // (and for an early exit) instead of waiting out the whole timeout.
  let failed = null;
  proc.stderr.on('data', (d) => {
    process.stderr.write(`[wrangler] ${d}`);
    if (String(d).includes('Workers runtime failed to start'))
      failed = 'its runtime failed to start';
  });
  proc.on('exit', (code, signal) => {
    failed ??= `it exited (${signal ?? code})`;
  });
  const stop = () => {
    try {
      process.kill(-proc.pid, 'SIGTERM');
    } catch {
      /* already gone */
    }
  };
  const url = `http://127.0.0.1:${PORT}`;
  // First run downloads wrangler, so allow up to two minutes.
  for (let i = 0; i < 120 && !failed; i++) {
    try {
      if ((await fetch(url)).ok) return { stop, url };
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  stop();
  throw new Error(
    failed
      ? `wrangler dev did not serve the build: ${failed} (see the [wrangler] lines above)`
      : 'wrangler dev did not start within 2 minutes',
  );
}

async function openPage(browser, base, { viewport, scenario, route = '/', clock }) {
  const context = await browser.newContext({
    viewport,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    timezoneId: 'Europe/London',
  });
  await installMocks(context, SCENARIOS[scenario], { clock });
  await context.addInitScript(seedStorage());
  // A just-unlocked, unseen badge so Home shows the trophy chip and its overlap
  // checks still run (the chip hides otherwise; see src/lib/trophyChip.ts).
  await context.addInitScript(() => {
    localStorage.setItem(
      'gridgreen-achievements-v1',
      JSON.stringify([
        { id: 'data_tracker', unlocked: true, unlockedAt: new Date().toISOString(), progress: 1 },
      ]),
    );
  });
  const page = await context.newPage();
  if (clock) {
    await page.clock.install({ time: new Date(clock) });
    await page.clock.resume();
  }
  await page.goto(base + route, { waitUntil: 'domcontentloaded' });
  return { context, page };
}

async function waitForHero(page) {
  await page
    .waitForFunction(
      () =>
        /gCO₂|Very Low|Very High/.test(
          document.querySelector('.home-scene-gauge')?.textContent || '',
        ),
      null,
      { timeout: 15000 },
    )
    .catch(() => {});
  await page.waitForTimeout(1500); // badge entrance + band typewriter
}

async function main() {
  const external = process.env.BASE_URL;
  const server = external ? null : await startPreview();
  const base = external || server.url;
  const browser = await chromium.launch(
    process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  );
  const failures = [];
  let checks = 0;
  try {
    for (const viewport of GUARD_VIEWPORTS) {
      for (const st of HERO_STATES) {
        const { context, page } = await openPage(browser, base, {
          viewport,
          scenario: st.scenario,
        });
        await waitForHero(page);
        failures.push(
          ...(await checkHero(page, {
            ...st,
            viewport,
            region: SCENARIOS[st.scenario].regionName ?? 'South Scotland',
          })),
        );
        if (st.scenario === 'zero-carbon')
          failures.push(...(await checkSheetEdge(page, { viewport })));
        checks++;
        await context.close();
      }
      // Daytime hero (sun visible): the sun must clear the trophy chip, so these
      // run on a fixed Europe/London clock instead of whatever time CI runs at.
      for (const clock of DAYTIME_CLOCKS) {
        const { context, page } = await openPage(browser, base, {
          viewport,
          scenario: 'zero-carbon',
          clock,
        });
        await waitForHero(page);
        failures.push(
          ...(await checkHero(page, {
            scenario: `zero-carbon @${clock.slice(11, 16)}`,
            expectBadge: true,
            viewport,
          })),
        );
        checks++;
        await context.close();
      }
      for (const route of new Set([...SCROLL_ROUTES, ...TAB_ROUTES])) {
        const { context, page } = await openPage(browser, base, {
          viewport,
          scenario: 'zero-carbon',
          route,
        });
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(1500);
        const minClearance = TAB_ROUTES.includes(route) ? TAB_MIN_CLEARANCE : 0;
        failures.push(...(await checkScrollSpace(page, { route, viewport, minClearance })));
        checks++;
        await context.close();
      }
    }
    for (const viewport of TAB_EXTRA_VIEWPORTS) {
      for (const route of TAB_ROUTES) {
        const { context, page } = await openPage(browser, base, {
          viewport,
          scenario: 'zero-carbon',
          route,
        });
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(1500);
        failures.push(
          ...(await checkScrollSpace(page, { route, viewport, minClearance: TAB_MIN_CLEARANCE })),
        );
        checks++;
        await context.close();
      }
    }
    for (const viewport of COMPACT_HERO_VIEWPORTS) {
      for (const st of HERO_STATES) {
        const { context, page } = await openPage(browser, base, {
          viewport,
          scenario: st.scenario,
        });
        await waitForHero(page);
        failures.push(
          ...(await checkHero(page, {
            ...st,
            expectMeta: true,
            viewport,
            region: SCENARIOS[st.scenario].regionName ?? 'South Scotland',
          })),
        );
        if (st.scenario === 'zero-carbon')
          failures.push(...(await checkSheetEdge(page, { viewport })));
        checks++;
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server?.stop();
  }
  if (failures.length) {
    console.error(
      `\nLayout guard: ${failures.length} failure(s) in ${checks} page checks:\n` +
        failures.map((f) => `  ✗ ${f}`).join('\n'),
    );
    process.exit(1);
  }
  console.log(`Layout guard: ${checks} page checks passed.`);
  process.exit(0); // don't let a stray handle keep CI waiting
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
