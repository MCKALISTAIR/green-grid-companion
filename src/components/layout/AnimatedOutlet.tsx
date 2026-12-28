import { useLocation } from '@/lib/router-compat';
import { rootRouteId, useMatches, useRouter } from '@tanstack/react-router';
import { Suspense, lazy, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getNavSlideDirection, type NavSlideDirection } from '@/lib/navTabs';
import { createPageSlideVariants, pageTransition } from '@/lib/motion';
import { PageLoader } from '@/components/ui/PageLoader';

const NotFound = lazy(() => import('@/pages/NotFound'));

/**
 * Captures the route element at mount so AnimatePresence can exit the
 * *previous* page while the new page enters. A live <Outlet /> would update
 * under the exiting node and both layers would show the new route.
 */
function FrozenRoute({ children }: { children: ReactNode }) {
  const [frozen] = useState(children);
  return <>{frozen}</>;
}

/** The page for the current URL: the matched route's component, or the not-found page. */
function useMatchedPage(): { key: string; page: ReactNode } {
  const router = useRouter();
  const leaf = useMatches({ select: (matches) => matches[matches.length - 1] });
  const leafRouteId = leaf?.routeId;
  if (!leafRouteId || leafRouteId === rootRouteId) {
    return { key: 'not-found', page: <NotFound /> };
  }
  const routes = router.routesById as unknown as Record<
    string,
    { options: { component?: ComponentType | undefined } } | undefined
  >;
  const Page = routes[leafRouteId]?.options.component;
  return { key: leaf.id, page: Page ? <Page /> : <NotFound /> };
}

export function AnimatedOutlet() {
  const location = useLocation();
  const { key: matchedKey, page: outlet } = useMatchedPage();
  const shouldReduceMotion = useReducedMotion();
  const prevPathRef = useRef(location.pathname);
  const directionRef = useRef<NavSlideDirection>('fade');

  if (location.pathname !== prevPathRef.current) {
    directionRef.current = getNavSlideDirection(prevPathRef.current, location.pathname);
    prevPathRef.current = location.pathname;
  }

  const slideVariants = createPageSlideVariants(shouldReduceMotion);
  const direction = directionRef.current;

  return (
    <AnimatePresence mode="popLayout" initial={false} custom={direction}>
      <motion.div
        key={matchedKey}
        custom={direction}
        variants={slideVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={pageTransition}
        className="w-full min-h-full"
      >
        {/*
          Suspense must live *inside* the keyed layer. An outer boundary would
          unmount AnimatePresence on chunk miss and kill the exit slide.
        */}
        <Suspense fallback={<PageLoader fullscreen={false} />}>
          <FrozenRoute>{outlet}</FrozenRoute>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}
