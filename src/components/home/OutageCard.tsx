import { AlertTriangle } from 'lucide-react';
import { ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { readTone } from '@/lib/tone';
import { OUTAGE_COPY, RETRYING_LABEL, toneBody } from '@/lib/voice/errorStatesCopy';

/**
 * Design state 11: NESO's feed is down and there is no saved reading. Only
 * render when useGridFailureKind says 'outage'. Retry shows progress while the
 * refetch runs.
 */
export function OutageCard({ onRetry }: { onRetry: () => void | Promise<unknown> }) {
  return (
    <ErrorStateCard
      testId="outage-card"
      tint="amber"
      icon={AlertTriangle}
      title={OUTAGE_COPY.title}
      body={toneBody(OUTAGE_COPY.body, readTone())}
      actions={[{ label: OUTAGE_COPY.action, onClick: onRetry, busyLabel: RETRYING_LABEL }]}
    />
  );
}
