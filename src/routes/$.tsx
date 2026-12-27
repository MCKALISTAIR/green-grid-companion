import { lazy, type ComponentType } from 'react';
import NotFound from '@/pages/NotFound';
import { createFileRoute } from '@tanstack/react-router';

// Dev/QA pages (/__turbine-test, /__scene-test, /__design-system) exist only in
// dev builds, or when a build sets VITE_ENABLE_DEV_ROUTES=true (the CI a11y audit
// does, to keep auditing /__design-system). In the production build neither is
// true, so the page chunks are dropped and those URLs are not found. Keep the dot form:
// Vite only replaces `import.meta.env.NAME` at build time, so with brackets the check
// ran at runtime and the build could not drop the chunks.
const DEV_ROUTES_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEV_ROUTES === 'true';

const DEV_PAGES: Record<string, ComponentType> = DEV_ROUTES_ENABLED
  ? {
      '__turbine-test': lazy(() => import('@/pages/TurbineTest')),
      '__scene-test': lazy(() => import('@/pages/SceneTest')),
      '__design-system': lazy(() => import('@/pages/DesignSystem')),
    }
  : {};

function DevPage() {
  const { _splat } = Route.useParams();
  const Page = _splat ? DEV_PAGES[_splat] : undefined;
  return Page ? <Page /> : <NotFound />;
}

export const Route = createFileRoute('/$')({
  component: DevPage,
});
