import { useLocation } from '@/lib/router-compat';
import { useTransitionNavigate } from '@/hooks/useTransitionNavigate';
import { Home, Trophy, CalendarDays, Settings2, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, type Transition } from 'framer-motion';
import { useHaptics } from '@/hooks/useHaptics';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { easeOutExpo } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { prefetchMainTab } from '@/lib/navTabs';
import { useUnseenBadge } from '@/lib/trophyChip';

const pillTransition = { type: 'spring' as const, stiffness: 450, damping: 25 };

interface BottomNavProps {
  onHomeClick?: (() => void) | undefined;
}

type TabDef = {
  id: string;
  path: string;
  label: string;
  Icon: typeof Home;
  tour?: string | undefined;
};

/** One active accent (primary green) — art direction: no rainbow Lucide docks. */
const TABS: TabDef[] = [
  { id: 'home', path: '/', label: 'Home', Icon: Home },
  { id: 'plan', path: '/planner', label: 'Plan', Icon: CalendarDays, tour: 'nav-plan' },
  { id: 'history', path: '/history', label: 'History', Icon: History, tour: 'nav-history' },
  { id: 'rank', path: '/map', label: 'Rank', Icon: Trophy, tour: 'nav-rank' },
  { id: 'settings', path: '/settings', label: 'Settings', Icon: Settings2 },
];

export function BottomNav({ onHomeClick }: BottomNavProps) {
  const navigate = useTransitionNavigate();
  const location = useLocation();
  const { selection } = useHaptics();
  const shouldReduceMotion = useReducedMotion();
  const unseenBadge = useUnseenBadge();

  const isActive = (path: string) => location.pathname === path;

  const iconPop = {
    initial: false as const,
    animate: shouldReduceMotion ? {} : { scale: [1, 1.12, 1] },
    transition: { duration: 0.22, ease: easeOutExpo } as Transition,
  };

  const handleClick = (path: string) => {
    selection();
    if (path === '/' && location.pathname === '/' && onHomeClick) {
      onHomeClick();
      return;
    }
    navigate(path);
  };

  return (
    <div id="bottom-nav" className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
      {/* Short fade from 28px above the dock to the page background at the dock's top, so content scrolling under it does not look cut off. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{
          height:
            'calc(var(--bottom-nav-height) + var(--bottom-nav-gap) + var(--bottom-safe-area) + 28px)',
          background:
            'linear-gradient(to bottom, transparent, hsl(var(--background)) 28px, hsl(var(--background)))',
        }}
      />
      <div className="pointer-events-auto nav-dock max-w-md mx-auto" data-testid="bottom-nav">
        <div className="grid grid-cols-5 h-[3.85rem] px-1.5">
          {TABS.map(({ id, path, label, Icon, tour }) => {
            const active = isActive(path);
            return (
              <Button
                key={id}
                variant="ghost"
                data-tour={tour}
                className={cn(
                  'group relative z-10 flex flex-col items-center gap-0.5 h-auto py-2 px-1 rounded-xl transition-all',
                  active
                    ? 'font-bold text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-transparent',
                )}
                onClick={() => handleClick(path)}
                onPointerEnter={() => prefetchMainTab(path)}
                onFocus={() => prefetchMainTab(path)}
              >
                {active && (
                  <motion.div
                    layoutId="bottom-nav-active-pill"
                    className="absolute inset-1 rounded-xl -z-10 bg-primary/12"
                    transition={pillTransition}
                  />
                )}
                <motion.span key={active ? `${id}-on` : `${id}-off`} {...iconPop}>
                  <Icon
                    className={cn(
                      'w-[1.35rem] h-[1.35rem] transition-transform duration-150 ease-out group-active:scale-90 group-active:-rotate-6 motion-reduce:transform-none',
                      active && 'drop-shadow-sm',
                    )}
                    strokeWidth={active ? 2.4 : 1.85}
                    fill={active ? 'currentColor' : 'none'}
                    fillOpacity={active ? 0.18 : 0}
                  />
                </motion.span>
                {id === 'rank' && unseenBadge && (
                  <span
                    data-testid="rank-badge-dot"
                    className="absolute top-1.5 left-1/2 ml-2 h-2.5 w-2.5 rounded-full bg-[#e0662f] ring-2 ring-background"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[10px] font-semibold tracking-wide">
                  {label}
                  {id === 'rank' && unseenBadge && <span className="sr-only"> (new badge)</span>}
                </span>
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
