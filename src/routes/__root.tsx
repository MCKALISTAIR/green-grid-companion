import { useEffect, useState, type ReactNode } from 'react';
import {
  ClientOnly,
  HeadContent,
  Scripts,
  createRootRouteWithContext,
  type ErrorComponentProps,
  useRouter,
} from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { HelmetProvider } from 'react-helmet-async';
import { App as CapacitorApp } from '@capacitor/app';
import { ThemeProvider } from '@/components/ThemeProvider';
import { BadgeSeenOnRoute } from '@/components/BadgeSeenOnRoute';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useCapacitor } from '@/hooks/useCapacitor';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useSmartPrefetch } from '@/hooks/useSmartPrefetch';
import ScrollToTop from '@/components/ScrollToTop';
import { logger } from '@/lib/logger';
import { AchievementManager } from '@/components/AchievementManager';
import { DirectorPanel } from '@/components/DirectorPanel';
import { SceneDirectorProvider } from '@/components/SceneDirectorProvider';
import { StatusBarManager } from '@/components/StatusBarManager';
import { ComponentErrorBoundary } from '@/components/ComponentErrorBoundary';
import { SplashScreen } from '@/components/SplashScreen';
import { DeepLinkHandler } from '@/components/DeepLinkHandler';
import { CookieConsent } from '@/components/CookieConsent';
import { LocationProvider } from '@/contexts/LocationContext';
import { RouteMetadata } from '@/components/RouteMetadata';
import { RESUME_REFETCH_KEYS } from '@/lib/resumeRefetch';
import { QUERY_CACHE_BUSTER } from '@/lib/version';
import { shouldPersistQuery } from '@/lib/elexonFallback';
import { markCarbonDataRefreshed } from '@/hooks/usePeriodicRefresh';
import { reportLovableError } from '@/lib/lovable-error-reporting';
// ported from main.tsx: browser start-up (monitoring, sign-in return, storage hydration).
import { bootReady } from '@/lib/boot';
import appCss from '../styles.css?url';

const TITLE = 'GridSense: GB Carbon Intensity';
const DESCRIPTION = 'Track GB carbon intensity and find the cleanest times to use electricity.';
const SHARE_IMAGE = 'https://getgridsense.com/og-image.png';
const SHARE_IMAGE_ALT = 'GridSense: know when your electricity is cleanest, and plan around it.';

// Prevent stale Service Worker caches from breaking the dev preview (ported from index.html).
const DEV_PREVIEW_SW_CLEANUP =
  "// Prevent stale Service Worker caches from breaking the dev preview.\n// Some browsers can keep an old SW controlling the page, serving outdated\n// JS chunks which leads to React hook crashes and even \"HTTP ERROR 412\".\n// NOTE: Skip this in Capacitor native apps (they run on capacitor:// or ionic:// schemes)\n(function () {\n  try {\n    var protocol = window.location.protocol || '';\n    // Skip for native Capacitor apps (capacitor://, ionic://, file://)\n    if (protocol === 'capacitor:' || protocol === 'ionic:' || protocol === 'file:') return;\n\n    // Also check for Capacitor in userAgent (fallback detection)\n    if (window.navigator && /Capacitor/i.test(window.navigator.userAgent)) return;\n\n    var host = window.location.hostname || '';\n    var isDevPreview = host.endsWith('.lovableproject.com');\n    // Don't trigger on localhost for Capacitor compatibility\n    if (!isDevPreview) return;\n    if (!('serviceWorker' in navigator)) return;\n\n    var key = 'gridsense_sw_cleared_v1';\n    if (sessionStorage.getItem(key)) return;\n\n    var hadSW = false;\n    var hadCache = false;\n    Promise.all([\n      navigator.serviceWorker.getRegistrations().then(function (regs) {\n        hadSW = regs.length > 0;\n        return Promise.all(\n          regs.map(function (r) {\n            return r.unregister();\n          }),\n        );\n      }),\n      'caches' in window\n        ? caches.keys().then(function (names) {\n            hadCache = names.length > 0;\n            return Promise.all(\n              names.map(function (n) {\n                return caches.delete(n);\n              }),\n            );\n          })\n        : Promise.resolve(),\n    ]).finally(function () {\n      sessionStorage.setItem(key, '1');\n      if (hadSW || hadCache) window.location.reload();\n    });\n  } catch (e) {\n    // no-op\n  }\n})();\n";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1.0, viewport-fit=cover',
      },
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { name: 'author', content: 'GridSense' },
      // iOS / Apple specific
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      { name: 'apple-mobile-web-app-title', content: 'GridSense' },
      // ThemeProvider syncs content to the resolved app theme (handles OS-forced light/dark).
      { name: 'theme-color', content: '#f1f7f9' },
      { name: 'format-detection', content: 'telephone=no' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      // RouteMetadata owns canonical and og:url to avoid homepage identity on other pages.
      { property: 'og:site_name', content: 'GridSense' },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { property: 'og:image', content: SHARE_IMAGE },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: SHARE_IMAGE_ALT },
      { property: 'og:locale', content: 'en_GB' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:site', content: '@GridSense' },
      { name: 'twitter:title', content: TITLE },
      { name: 'twitter:description', content: DESCRIPTION },
      { name: 'twitter:image', content: SHARE_IMAGE },
      { name: 'twitter:image:alt', content: SHARE_IMAGE_ALT },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500;1,600&display=swap',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inconsolata:wght@400;600;700&display=swap',
      },
      { rel: 'stylesheet', href: appCss },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon.png' },
      { rel: 'icon', type: 'image/png', href: '/icon-192.png' },
      { rel: 'manifest', href: '/manifest.json' },
    ],
    scripts: [{ children: DEV_PREVIEW_SW_CLEANUP }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: RootContent,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <div id="root">{children}</div>
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Static first screen: useful with or without JavaScript, and what the server
 * sends. The live app replaces it in the browser, so no made-up live reading is
 * ever shown here.
 */
function StaticFirstScreen() {
  return (
    <main className="gs-first-screen">
      <div className="gs-first-screen-card">
        <div className="gs-first-screen-brand">
          <img src="/icon-192.png" alt="" width={56} height={56} />
          <span>GridSense</span>
        </div>
        <p className="gs-first-screen-eyebrow">Great Britain&apos;s electricity, at a glance</p>
        <h1>Know when your electricity is cleanest.</h1>
        <p className="gs-first-screen-description">
          Track GB carbon intensity and find the cleanest times to use electricity. Get a local
          forecast, then plan your dishwasher, washing machine or EV charge around it.
        </p>
        <img
          className="gs-first-screen-preview"
          src="/og-image.png"
          alt="GB carbon intensity: know when your electricity is cleanest, and plan around it."
          width={1200}
          height={630}
        />
        <a className="gs-first-screen-cta" href="/">
          See today&apos;s intensity
        </a>
        <p className="gs-first-screen-source">Uses forecast and estimated data from NESO.</p>
        <p className="gs-first-screen-links">
          <a href="/help">How it works</a> · <a href="/privacy">Privacy</a>
        </p>
      </div>
    </main>
  );
}

/** Holds the app until browser start-up (ported from main.tsx) has finished. */
function BootGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'pending' | 'ready' | 'blocked'>('pending');

  useEffect(() => {
    let active = true;
    void bootReady.then((ok) => {
      if (active) setState(ok ? 'ready' : 'blocked');
    });
    return () => {
      active = false;
    };
  }, []);

  if (state === 'blocked') return null;
  if (state === 'pending') return <StaticFirstScreen />;
  return <>{children}</>;
}

function AppContent() {
  const { queryClient } = Route.useRouteContext();
  const [showSplash, setShowSplash] = useState(() => {
    const hasShownSession = sessionStorage.getItem('gridsense-splash-shown') === 'true';
    if (hasShownSession) {
      return false;
    }
    return localStorage.getItem('skip_splash') !== 'true';
  });

  const handleSplashComplete = () => {
    setShowSplash(false);
    sessionStorage.setItem('gridsense-splash-shown', 'true');
  };

  // Initialize Capacitor for native platforms
  useCapacitor();

  // Smart prefetch saved locations in the background
  useSmartPrefetch();

  // Listen for App Resume (coming from background)
  useEffect(() => {
    const handleAppStateChange = async (state: { isActive: boolean }) => {
      if (state.isActive) {
        logger.info('App resumed, refreshing carbon data');
        markCarbonDataRefreshed();
        // Force refetch of critical carbon data queries regardless of stale time
        await Promise.all(
          RESUME_REFETCH_KEYS.map((queryKey) =>
            queryClient.refetchQueries({ queryKey: [...queryKey], type: 'active' }),
          ),
        );
      }
    };

    const subscription = CapacitorApp.addListener('appStateChange', handleAppStateChange);

    return () => {
      void subscription.then((handle) => handle.remove());
    };
  }, [queryClient]);

  return (
    <>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <OfflineIndicator />
      {/* Position/offset live in ui/sonner.tsx: bottom above the dock on phones, top on desktop. */}
      <Sonner />
      <RouteMetadata />
      <ComponentErrorBoundary name="Status Bar Manager">
        <StatusBarManager />
      </ComponentErrorBoundary>
      <DeepLinkHandler />
      <ScrollToTop />
      <BadgeSeenOnRoute />
      {/* AppLayout's AnimatedOutlet renders the matched page (and the not-found page). */}
      <AppLayout />
      <CookieConsent />
    </>
  );
}

function AppProviders() {
  const { queryClient } = Route.useRouteContext();
  const [persister] = useState(() =>
    createSyncStoragePersister({
      storage: window.localStorage,
      key: 'gridsense-query-cache',
      // Throttle writes to 2s to avoid perf impact
      throttleTime: 2000,
    }),
  );

  return (
    <HelmetProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: 1000 * 60 * 60 * 24,
          buster: QUERY_CACHE_BUSTER,
          // The GB estimate from Elexon is live-only: never saved as a "last known" reading.
          dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
        }}
      >
        <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme">
          <TooltipProvider>
            <ErrorBoundary>
              <LocationProvider>
                <SceneDirectorProvider>
                  <AchievementManager />
                  <DirectorPanel />
                  <AppContent />
                </SceneDirectorProvider>
              </LocationProvider>
            </ErrorBoundary>
          </TooltipProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </HelmetProvider>
  );
}

/**
 * The app reads device storage, the OS theme and native plugins on its first
 * render, so it renders in the browser only; the server sends the static first
 * screen, exactly as index.html used to.
 */
function RootContent() {
  return (
    <ClientOnly fallback={<StaticFirstScreen />}>
      <BootGate>
        <AppProviders />
      </BootGate>
    </ClientOnly>
  );
}

function RootComponent() {
  return <RootContent />;
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: 'tanstack_root_error_component' });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="text-2xl font-semibold">This page didn&apos;t load</h1>
        <p className="text-muted-foreground">
          Something went wrong on our end. You can try again or go back home.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className="min-h-11 rounded-lg bg-primary px-5 font-semibold text-primary-foreground"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-5 font-semibold"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}
