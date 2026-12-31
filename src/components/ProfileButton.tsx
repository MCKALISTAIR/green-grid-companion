import { UserRound } from 'lucide-react';
import { useTransitionNavigate } from '@/hooks/useTransitionNavigate';

/** Opens Settings, which sits behind this profile button rather than in the tab bar. */
export function ProfileButton() {
  const navigate = useTransitionNavigate();
  return (
    <button
      type="button"
      aria-label="Settings"
      onClick={() => navigate('/settings')}
      className="fixed right-3 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-card/90 text-foreground shadow-sm backdrop-blur-md lg:hidden"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      <UserRound className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />
    </button>
  );
}
