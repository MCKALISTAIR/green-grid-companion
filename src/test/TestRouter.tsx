import { useState, type ReactNode } from 'react';
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';

/** A real in-memory TanStack router for isolated page tests. */
export function TestRouter({
  children,
  initialEntries = ['/'],
  routes,
}: {
  children?: ReactNode;
  initialEntries?: string[];
  routes?: { path: string; element: ReactNode }[];
}) {
  const [router] = useState(() => {
    const root = createRootRoute({ component: () => <Outlet /> });
    const pages = routes ?? [{ path: '$', element: children }];
    const tree = root.addChildren(
      pages.map(({ path, element }) =>
        createRoute({ getParentRoute: () => root, path, component: () => <>{element}</> }),
      ),
    );
    return createRouter({
      routeTree: tree,
      history: createMemoryHistory({ initialEntries }),
      defaultPendingMinMs: 0,
    });
  });
  return <RouterProvider router={router} />;
}
