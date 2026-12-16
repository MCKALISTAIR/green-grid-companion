/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Sentry DSN for the web/iOS bundle. Public by design; set at build time. */
  readonly VITE_SENTRY_DSN?: string;
  /** Optional override for the Sentry environment tag. */
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  /** Injected by vite.config.ts from package.json "version". */
  readonly VITE_APP_VERSION: string;
  readonly PACKAGE_VERSION: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID: string;
  /** Apple Services ID for web sign-in token revocation. */
  readonly VITE_APPLE_SERVICES_ID?: string;
  /** 'true' keeps the dev/QA pages in a production build (CI a11y audit). */
  readonly VITE_ENABLE_DEV_ROUTES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
