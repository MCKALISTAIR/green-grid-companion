import { AlertTriangle } from 'lucide-react';
import { ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { isReadingStale } from '@/lib/voice/statesCopy';
import { RETRYING_LABEL, STALE_COPY } from '@/lib/voice/errorStatesCopy';

interface StaleReadingNoticeProps {
  /** API half-hour start of the reading on screen (ISO). */
  readingFrom?: string | undefined;
  onRetry: () => void | Promise<unknown>;
  nowMs?: number | undefined;
  /** Show even if not an hour old (e.g. the refresh just failed). */
  force?: boolean | undefined;
  /** NESO's feed is down (5xx, timeout or empty reply): say so, with the saved reading's time. */
  outage?: boolean | undefined;
}

/** Design state 2: says plainly when the number on screen may be out of date. Always Plain. */
export function StaleReadingNotice({
  readingFrom,
  onRetry,
  nowMs,
  force,
  outage,
}: StaleReadingNoticeProps) {
  if (!readingFrom || (!force && !outage && !isReadingStale(readingFrom, nowMs))) return null;
  const at = new Date(readingFrom);
  return (
    <ErrorStateCard
      testId="stale-reading-notice"
      tint="amber"
      icon={AlertTriangle}
      title={outage ? STALE_COPY.outageTitle : STALE_COPY.title}
      body={outage ? STALE_COPY.outageBody(at, new Date(nowMs ?? Date.now())) : STALE_COPY.body(at)}
      actions={[{ label: STALE_COPY.action, onClick: onRetry, busyLabel: RETRYING_LABEL }]}
    />
  );
}
