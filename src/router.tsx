import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Keep data fresh for 5 minutes
        staleTime: 5 * 60 * 1000,
        // Cache data for 24 hours to survive app restarts / offline
        gcTime: 1000 * 60 * 60 * 24,
        // Retry failed requests
        retry: 2,
        // Refetch on window focus
        refetchOnWindowFocus: true,
        // Refetch when reconnecting to network
        refetchOnReconnect: true,
        // Only refetch on mount if data is stale (respects staleTime)
        refetchOnMount: true,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // ScrollToTop owns scroll position so it does not fight the page slide.
    scrollRestoration: false,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
