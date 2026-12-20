import { Activity } from 'lucide-react';
import { ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { ExternalLink } from '@/components/attribution/DataAttribution';
import { ATTRIBUTION, elexonAttributionStatement } from '@/lib/attribution';
import { GB_ESTIMATE_COPY, RETRYING_LABEL } from '@/lib/voice/errorStatesCopy';

interface GbEstimateNoticeProps {
  /** Start of the Elexon 5-minute interval the estimate describes (ISO). */
  asOf: string;
  /** The user picked a region: say this is not their region's figure. */
  regional: boolean;
  onRetry: () => void | Promise<unknown>;
}

/**
 * NESO's feed is down and the hero shows GridSense's GB-wide estimate from
 * Elexon grid data: badge it, say what it is and when it's from, credit BMRS
 * and NESO's embedded solar and wind figures, and offer a NESO retry.
 */
export function GbEstimateNotice({ asOf, regional, onRetry }: GbEstimateNoticeProps) {
  const at = new Date(asOf);
  return (
    <ErrorStateCard
      testId="gb-estimate-notice"
      tint="blue"
      icon={Activity}
      title={GB_ESTIMATE_COPY.title}
      actions={[{ label: GB_ESTIMATE_COPY.action, onClick: onRetry, busyLabel: RETRYING_LABEL }]}
    >
      <span
        data-testid="gb-estimate-badge"
        className="mt-2 inline-flex items-center rounded-full bg-[#e2ecfb] px-2.5 py-0.5 text-xs font-bold text-[#24508f] dark:bg-[#24508f]/35 dark:text-[#93c5fd]"
      >
        {GB_ESTIMATE_COPY.badge}
      </span>
      <p className="mt-2 text-sm leading-[1.4] text-[#3c4752] dark:text-muted-foreground">
        {GB_ESTIMATE_COPY.body(at, regional)}
      </p>
      <p data-testid="gb-estimate-attribution" className="mt-2 text-xs text-muted-foreground">
        <ExternalLink href={ATTRIBUTION.elexon.licenceUrl}>
          {elexonAttributionStatement(at.getFullYear())}
        </ExternalLink>
        . {ATTRIBUTION.nesoDataPortal.statement}.
      </p>
    </ErrorStateCard>
  );
}
