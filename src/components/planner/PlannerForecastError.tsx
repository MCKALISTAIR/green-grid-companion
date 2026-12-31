import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { ErrorActionButton, ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { PLANNER_ERROR_COPY } from '@/lib/voice/errorStatesCopy';

interface PlannerForecastErrorProps {
  body: string;
  onRetry: () => void;
}

export function PlannerForecastError({ body, onRetry }: PlannerForecastErrorProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [inlineVisible, setInlineVisible] = useState(false);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || typeof IntersectionObserver === 'undefined') return;

    let observer: IntersectionObserver | undefined;
    let previousBottom = -1;

    const observe = () => {
      // The floating tab bar covers the bottom of the viewport, so a card behind it
      // is not on screen for the user.
      const dock = document.querySelector('#bottom-nav .nav-dock');
      const dockRect = dock?.getBoundingClientRect();
      const bottom =
        dockRect && dockRect.height > 0
          ? Math.max(0, Math.round(window.innerHeight - dockRect.top))
          : 0;
      if (observer && bottom === previousBottom) return;
      previousBottom = bottom;
      observer?.disconnect();

      const rect = card.getBoundingClientRect();
      setInlineVisible(
        rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight - bottom,
      );

      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (entry) setInlineVisible(entry.isIntersecting && entry.intersectionRatio > 0);
        },
        { threshold: 0, rootMargin: `0px 0px -${bottom}px 0px` },
      );
      observer.observe(card);
    };

    observe();
    window.addEventListener('resize', observe);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', observe);
    };
  }, []);

  return (
    <>
      <div ref={cardRef}>
        <ErrorStateCard
          testId="planner-error"
          role="alert"
          tint="amber"
          icon={AlertTriangle}
          title={PLANNER_ERROR_COPY.title}
          body={body}
          actions={[{ label: PLANNER_ERROR_COPY.action, onClick: onRetry }]}
        />
      </div>
      {/* Short screens (320x568): a sticky Retry above the dock so the primary
          action is on screen without scrolling. Portalled: a transformed
          ancestor (pull-to-refresh) would otherwise trap position: fixed. */}
      {!inlineVisible &&
        createPortal(
          <div
            data-testid="planner-error-sticky"
            style={{
              bottom:
                'calc(var(--bottom-nav-height) + var(--bottom-nav-gap) + var(--bottom-safe-area) + 28px + 8px)',
            }}
            className="fixed inset-x-4 z-30 flex items-center justify-between gap-3 rounded-[20px] border border-border/60 bg-white p-2 pl-4 shadow-lg dark:bg-card [@media(min-height:701px)]:hidden"
          >
            <span className="text-sm font-bold text-foreground">{PLANNER_ERROR_COPY.title}</span>
            <ErrorActionButton label={PLANNER_ERROR_COPY.action} onClick={onRetry} />
          </div>,
          document.body,
        )}
      {/* Keep the space stable as the banner appears and disappears, so the page
          does not move and the inline card does not toggle the observer again. */}
      <div aria-hidden="true" className="h-[54px] [@media(min-height:701px)]:hidden" />
    </>
  );
}
