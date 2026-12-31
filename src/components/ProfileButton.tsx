import { UserRound } from 'lucide-react';
import { Link } from '@/lib/router-compat';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ITEMS = [
  { label: 'History', to: '/history' },
  { label: 'Saved locations', to: '/locations' },
  { label: 'Trophy room', to: '/achievements' },
  { label: 'Settings', to: '/settings' },
] as const;

/** Profile menu in the page header. Settings is last. Not fixed, so content does not scroll under it. */
export function ProfileButton({ tone = 'default' }: { tone?: 'default' | 'hero' }) {
  const hero = tone === 'hero';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Profile menu"
          className={
            hero
              ? 'absolute z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-black/35 text-white shadow-sm backdrop-blur-md'
              : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-card text-foreground'
          }
          style={
            hero
              ? {
                  top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
                  right: 'calc(env(safe-area-inset-right, 0px) + 12px)',
                }
              : { marginRight: 'env(safe-area-inset-right, 0px)' }
          }
        >
          <UserRound className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {ITEMS.map((item) => (
          <DropdownMenuItem key={item.to} asChild className="min-h-11 cursor-pointer">
            <Link to={item.to}>{item.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
