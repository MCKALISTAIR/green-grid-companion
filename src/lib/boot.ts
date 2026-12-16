/**
 * Browser start-up, ported from main.tsx. Runs once when this module first loads
 * in the browser, before the app tree renders; the server never runs it.
 */
import { toast } from 'sonner';
import { initMonitoring } from './monitoring';
import { logger } from './logger';
import { hydrateAppStorage } from './appStorage';
import { installExternalLinkHandler } from './openExternal';
import { captureOAuthRedirect, completeOAuthRedirect, stripOAuthParams } from './oauthRedirect';
import { consumeOAuthStart } from './oauthIntent';
import { supabase } from '@/integrations/supabase/client';
import { installStaleChunkReload } from './staleChunkReload';
import { installAnonMigration } from './anonMigration';
import { shouldBlockFraming } from './frameGuard';

async function startBrowserApp(): Promise<boolean> {
  // Error monitoring (Sentry). Enabled in production once VITE_SENTRY_DSN is set;
  // tracing + Session Replay only run after cookie-banner consent.
  initMonitoring({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    version: import.meta.env.VITE_APP_VERSION,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT,
    isDev: import.meta.env.DEV,
    hostname: window.location.hostname,
  });

  // BH-119: read Google/Apple sign-in tokens from the URL before anything can
  // navigate (the "no postcode -> /onboarding" redirect used to drop them).
  const oauthReturn = captureOAuthRedirect(window.location.href);
  // BH-145/146: take tokens out of the address bar straight away, before
  // supabase-js, the router or Sentry can see them.
  if (oauthReturn) {
    try {
      window.history.replaceState(window.history.state, '', stripOAuthParams(window.location.href));
    } catch {
      // completeOAuthRedirect strips again later
    }
  }

  // BH-131: an open tab whose old chunks were removed by a deploy reloads once.
  installStaleChunkReload({
    target: window,
    storage: sessionStorage,
    reload: () => window.location.reload(),
  });

  // BH-129: move anonymous Octopus data to the account after any sign-in,
  // including a web OAuth return that lands outside Settings.
  installAnonMigration({
    onAuthStateChange: (cb) => supabase.auth.onAuthStateChange(cb),
    invoke: (previousUserId, previousUserToken) =>
      supabase.functions.invoke('octopus-energy', {
        body: { action: 'migrate-data', previousUserId, previousUserToken },
      }),
    storage: localStorage,
    onMigrated: ({ credentials, meters = 0, footprint_records = 0 }) => {
      if (credentials || meters > 0) {
        toast.success(`Restored ${meters} meter(s) and ${footprint_records} records`);
      }
    },
    onError: (error) => logger.warn('Data migration failed', { error: String(error) }),
  });

  // Native: external links open in SFSafariViewController, not Safari (BH-51).
  installExternalLinkHandler();

  if (import.meta.env.DEV) {
    logger.info('GridSense starting in development mode', {
      version: import.meta.env.VITE_APP_VERSION,
    });
  }

  // Native: load saved settings from Preferences before the first render so the
  // app never flashes default state. Web resolves immediately.
  // Web OAuth return (BH-119): store the session and clean the URL first. Only
  // waits when the URL actually carries sign-in tokens or an error.
  await Promise.allSettled([
    hydrateAppStorage(),
    completeOAuthRedirect(oauthReturn, {
      auth: supabase.auth,
      location: window.location,
      history: window.history,
      warn: (message, context) => logger.warn(message, context),
      consumeIntent: () => consumeOAuthStart(),
    }),
  ]);

  // BH-151: never render the app inside someone else's frame on production.
  if (shouldBlockFraming(window)) {
    try {
      window.top!.location.href = window.location.href;
    } catch {
      // Sandboxed frame: just stay blank.
    }
    return false;
  }
  return true;
}

/** Resolves true when the app may render, false when it must stay blank (framed). */
export const bootReady: Promise<boolean> =
  typeof window === 'undefined' ? Promise.resolve(false) : startBrowserApp();
