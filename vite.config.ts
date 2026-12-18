// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { readFileSync } from "node:fs";
import { apiContractPlugin } from "./scripts/api-contract";

// Single source of truth for the release version (Sentry release, PACKAGE_VERSION).
const pkgVersion: string = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf-8"),
).version;

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [apiContractPlugin()],
    define: {
      "import.meta.env.PACKAGE_VERSION": JSON.stringify(pkgVersion),
      "import.meta.env.VITE_APP_VERSION": JSON.stringify(pkgVersion),
    },
    server: {
      proxy: {
        "^/~oauth": {
          target: "https://gridsense-app.lovable.app",
          changeOrigin: true,
        },
      },
    },
  },
});
