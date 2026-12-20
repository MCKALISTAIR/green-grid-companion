import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Design's error-state card (artpass/errors/SPEC.md). */
export type ErrorTint = 'amber' | 'red' | 'blue';

const TINT: Record<ErrorTint, string> = {
  amber: 'bg-[#fff1d6] text-[#9a5b00]',
  red: 'bg-[#fde4e1] text-[#a3261a]',
  blue: 'bg-[#e2ecfb] text-[#24508f] dark:bg-[#24508f]/35 dark:text-[#93c5fd]',
};

export interface ErrorAction {
  label: string;
  /** Return a promise to show `busyLabel` and a spinner until it settles. */
  onClick: () => void | Promise<unknown>;
  kind?: 'primary' | 'secondary' | 'destructive' | undefined;
  /** Shown while the promise from onClick is pending (e.g. "Trying again…"). */
  busyLabel?: string | undefined;
}

export function ErrorActionButton({ label, onClick, kind = 'primary', busyLabel }: ErrorAction) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const handleClick = () => {
    if (busy) return;
    const result = onClick();
    if (!busyLabel || !result || typeof (result as Promise<unknown>).then !== 'function') return;
    setBusy(true);
    void (result as Promise<unknown>)
      .catch(() => undefined)
      .finally(() => {
        if (mounted.current) setBusy(false);
      });
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-busy={busy || undefined}
      className={cn(
        'gap-2 disabled:cursor-progress disabled:opacity-80',
        'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        kind === 'primary' && 'bg-[#2f7d5b] text-white hover:bg-[#276b4e]',
        kind === 'destructive' && 'bg-[#a3261a] text-white hover:bg-[#8a2016]',
        kind === 'secondary' && 'border border-border bg-background text-foreground hover:bg-muted',
      )}
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {busy ? busyLabel : label}
    </button>
  );
}

interface ErrorStateCardProps {
  tint: ErrorTint;
  icon: LucideIcon;
  /** Optional: without one, the icon sits beside the body (BH-89's offline card). */
  title?: string | undefined;
  body?: ReactNode | undefined;
  actions?: ErrorAction[] | undefined;
  children?: ReactNode | undefined;
  className?: string | undefined;
  testId?: string | undefined;
  /** 'alert' for failures the user just caused; 'status' otherwise. */
  role?: 'status' | 'alert' | undefined;
}

export function ErrorStateCard({
  tint,
  icon: Icon,
  title,
  body,
  actions,
  children,
  className,
  testId,
  role = 'status',
}: ErrorStateCardProps) {
  const badge = (
    <span
      className={cn(
        'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
        TINT[tint],
      )}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
  if (!title) {
    return (
      <div
        role={role}
        data-testid={testId}
        data-tint={tint}
        className={cn(
          'flex items-start gap-2.5 rounded-[20px] border border-border/60 bg-white p-4 shadow-sm dark:bg-card',
          className,
        )}
      >
        {badge}
        <div className="min-w-0 flex-1">
          {body && (
            <p className="text-sm leading-[1.4] text-[#3c4752] dark:text-muted-foreground">
              {body}
            </p>
          )}
          {children}
          {actions && actions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {actions.map((a) => (
                <ErrorActionButton key={a.label} {...a} />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div
      role={role}
      data-testid={testId}
      data-tint={tint}
      className={cn(
        'rounded-[20px] border border-border/60 bg-white p-4 shadow-sm dark:bg-card',
        className,
      )}
    >
      <h3 className="flex items-center gap-2.5 text-base font-extrabold leading-tight text-foreground">
        {badge}
        {title}
      </h3>
      {body && (
        <p className="mt-2 text-sm leading-[1.4] text-[#3c4752] dark:text-muted-foreground">
          {body}
        </p>
      )}
      {children}
      {actions && actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((a) => (
            <ErrorActionButton key={a.label} {...a} />
          ))}
        </div>
      )}
    </div>
  );
}
