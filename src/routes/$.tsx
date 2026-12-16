import { lazy, type ComponentType } from 'react';
import { createFileRoute, notFound } from '@tanstack/react-router';

// Dev/QA pages (/__turbine-test, /__scene-test, /__design-system) exist only in
// dev builds, or when a build sets VITE_ENABLE_DEV_ROUTES=true (the CI a11y audit
// does, to keep auditing /__design-system). In the production build neither is
// true, so the page chunks are dropped and those URLs are not found.
const DEV_ROUTES_ENABLED = import.meta.env.DEV || import.meta.env['VITE_ENABLE_DEV_ROUTES'] === 'true';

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
  return Page ? <Page /> : null;
}

export const Route = createFileRoute('/$')({
  beforeLoad: ({ params }) => {
    if (!params._splat || !(params._splat in DEV_PAGES)) throw notFound();
  },
  component: DevPage,
});
