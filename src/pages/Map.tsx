import { useMemo, useState } from 'react';
import { getConditionParts } from '@/lib/conditionLabels';
import { useQuery } from '@tanstack/react-query';
import { getAllRegions, getIntensityColor } from '@/lib/carbonApi';
import { UKMap } from '@/components/UKMap';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ErrorState } from '@/components/ErrorState';
import { getErrorInfo } from '@/lib/errorUtils';
import { ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { RANK_EMPTY_COPY, toneBody } from '@/lib/voice/errorStatesCopy';
import { readTone } from '@/lib/tone';

import { PullToRefresh } from '@/components/PullToRefresh';
import { Map as MapIcon, Pin, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import { PageHeader } from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { createFadeUpVariants, pageTransition, stateTransition } from '@/lib/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export default function MapPage() {
  const shouldReduceMotion = useReducedMotion();
  const contentVariants = createFadeUpVariants(shouldReduceMotion);
  const [showMap, setShowMap] = useState(true);
  // Only animate the map open when the user taps the toggle; on first load it must
  // appear at full height or the list below slides down (CLS ~0.3 on phones).
  const [mapToggled, setMapToggled] = useState(false);
  const [selectedRegionId, setSelectedRegionId] = useState<number | null>(null);
  const [pinnedRegionId, setPinnedRegionId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: regions,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['all-regions'],
    queryFn: ({ signal }) => getAllRegions(signal),
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
    // BH-136: Rank isn't on the half-hour timer, so while it's open (and
    // visible) check every 5 min; a new half hour shows within 5 min of NESO.
    refetchInterval: 1000 * 60 * 5,
  });

  const sortedRegions = regions
    ? [...regions].sort((a, b) => a.intensity.forecast - b.intensity.forecast)
    : [];

  // Handle error state
  if (isError) {
    const errorInfo = getErrorInfo(error);
    return (
      <div className="page-shell page-shell--fit">
        <div className="page-shell-inner">
          <PageHeader title="Regions" className="mb-4" />
          <ErrorState
            title={errorInfo.title}
            description={errorInfo.description}
            retry={() => refetch()}
            fullScreen
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell page-shell--fit">
      <PullToRefresh
        onRefresh={async () => {
          await refetch();
        }}
      >
        <div className="page-shell-inner space-y-4">
          <PageHeader
            title="Regions"
            actions={
              <Button
                variant={showMap ? 'default' : 'outline'}
                size="icon"
                onClick={() => {
                  setMapToggled(true);
                  setShowMap(!showMap);
                }}
                className="rounded-full min-h-11 min-w-11 h-11 w-11 shadow-sm"
                aria-label={showMap ? 'Hide map' : 'Show map'}
                aria-pressed={showMap}
              >
                {showMap ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <MapIcon className="w-5 h-5" aria-hidden="true" />
                )}
              </Button>
            }
          />

          <AnimatePresence mode="wait" initial={false}>
            {isLoading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={stateTransition}
                className="space-y-3"
              >
                {/* Same box as the map frame + UKMap and the note line, so the list
                    doesn't jump down when regions load (CLS 0.1-0.3 before). */}
                {showMap && (
                  <div className="-mx-1 px-2">
                    <Skeleton
                      data-testid="rank-map-skeleton"
                      className="w-full aspect-[0.61] mx-auto mt-4 mb-12 rounded-3xl"
                    />
                  </div>
                )}
                <Skeleton className="h-4 w-3/4" />
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="sheet-surface p-4 flex items-center justify-between">
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-4 w-1/4" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                    <Skeleton className="w-12 h-6 rounded-full" />
                  </Card>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="content"
                variants={contentVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={stateTransition}
                className="space-y-6"
              >
                {/* Design state 5: no regional figures. Overlay the map, keep the page. */}
                {sortedRegions.length === 0 && (
                  <div className="relative" data-testid="rank-empty">
                    <div aria-hidden="true" className="pointer-events-none opacity-40">
                      <UKMap regions={[]} />
                    </div>
                    <div className="absolute inset-x-0 top-6 flex justify-center px-2">
                      <ErrorStateCard
                        className="w-full max-w-md"
                        tint="blue"
                        icon={MapIcon}
                        title={RANK_EMPTY_COPY.title}
                        body={toneBody(RANK_EMPTY_COPY.body, readTone())}
                        actions={[{ label: RANK_EMPTY_COPY.action, onClick: () => void refetch() }]}
                      />
                    </div>
                  </div>
                )}

                {/* Toggleable Map View */}
                <AnimatePresence initial={false}>
                  {showMap && sortedRegions.length > 0 && (
                    <motion.div
                      initial={
                        mapToggled
                          ? shouldReduceMotion
                            ? { opacity: 0 }
                            : { height: 0, opacity: 0 }
                          : false
                      }
                      animate={shouldReduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={pageTransition}
                      className="overflow-hidden -mx-1 px-2"
                      data-testid="rank-map-frame"
                    >
                      <UKMap
                        regions={regions || []}
                        selectedRegionId={selectedRegionId || undefined}
                        onRegionSelect={(id) => {
                          setSelectedRegionId(id);
                          const element = document.getElementById(`region-card-${id}`);
                          if (element) {
                            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <p data-testid="rank-estimate-note" className="text-xs text-muted-foreground">
                  NESO forecasts for this half hour. Regional figures are modelled estimates.
                </p>

                {sortedRegions.length > 0 && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <Input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter regions…"
                        aria-label="Filter regions"
                        className="pl-9 pr-9 h-10 bg-card/70"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear region filter"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {pinnedRegionId !== null &&
                      (() => {
                        const pinned = sortedRegions.find((r) => r.regionid === pinnedRegionId);
                        const compareTarget =
                          sortedRegions.find(
                            (r) => r.regionid === selectedRegionId && r.regionid !== pinnedRegionId,
                          ) ?? sortedRegions[0];
                        if (!pinned || !compareTarget || pinned.regionid === compareTarget.regionid)
                          return null;
                        const delta = pinned.intensity.forecast - compareTarget.intensity.forecast;
                        const deltaText =
                          delta === 0
                            ? 'Same intensity'
                            : delta > 0
                              ? `+${delta} gCO₂/kWh higher`
                              : `${Math.abs(delta)} gCO₂/kWh cleaner`;
                        return (
                          <Card
                            data-testid="rank-compare-banner"
                            className="sheet-surface p-3 border-primary/20 bg-primary/5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-foreground">
                                {pinned.shortname}
                              </span>{' '}
                              <span className="text-muted-foreground">
                                vs {compareTarget.shortname}:
                              </span>{' '}
                              <span className="font-semibold text-primary">{deltaText}</span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs shrink-0"
                              onClick={() => setPinnedRegionId(null)}
                            >
                              Unpin
                            </Button>
                          </Card>
                        );
                      })()}
                  </div>
                )}

                <div className="grid gap-3">
                  {sortedRegions
                    .filter((region) =>
                      searchQuery.trim()
                        ? region.shortname.toLowerCase().includes(searchQuery.trim().toLowerCase())
                        : true,
                    )
                    .map((region) => {
                      const idx = sortedRegions.findIndex((r) => r.regionid === region.regionid);
                      const isPinned = pinnedRegionId === region.regionid;
                      return (
                        <div
                          key={region.regionid}
                          id={`region-card-${region.regionid}`}
                          className="scroll-mt-4"
                        >
                          <Card
                            className={cn(
                              'sheet-surface p-4 flex items-center justify-between transition-all duration-350 cursor-pointer active:scale-[0.99]',
                              selectedRegionId === region.regionid
                                ? 'ring-2 ring-primary bg-primary/10 border-primary/30 scale-[1.015]'
                                : 'hover:bg-card/80',
                            )}
                            onClick={() => setSelectedRegionId(region.regionid)}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                                  idx === 0
                                    ? 'bg-primary/15 text-primary'
                                    : idx === 1
                                      ? 'bg-muted text-foreground'
                                      : idx === 2
                                        ? 'bg-accent/20 text-accent-foreground'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {idx + 1}
                              </div>
                              <div>
                                <h2 className="font-semibold text-sm">{region.shortname}</h2>
                                <div className="relative overflow-hidden text-[12px] inline-flex items-center px-1.5 py-0.5 rounded-full mt-0.5">
                                  <span
                                    aria-hidden="true"
                                    className={`absolute inset-0 ${getIntensityColor(region.intensity.index)} opacity-20`}
                                  />
                                  <span
                                    data-testid="rank-band-pill"
                                    className="relative font-medium text-[#0f1a24]"
                                  >
                                    {getConditionParts(region.intensity.index, 'plain').band}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={cn(
                                  'min-h-11 min-w-11',
                                  isPinned ? 'text-primary' : 'text-muted-foreground',
                                )}
                                aria-label={
                                  isPinned
                                    ? `Unpin ${region.shortname}`
                                    : `Pin ${region.shortname} to compare`
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPinnedRegionId((cur) =>
                                    cur === region.regionid ? null : region.regionid,
                                  );
                                }}
                              >
                                <Pin
                                  className={cn('w-4 h-4', isPinned && 'fill-current')}
                                  aria-hidden="true"
                                />
                              </Button>
                              <div className="text-right">
                                <div className="text-xl font-bold font-mono tabular-nums">
                                  {region.intensity.forecast}
                                </div>
                                <div className="text-[12px] text-muted-foreground">gCO₂/kWh</div>
                              </div>
                            </div>
                          </Card>
                        </div>
                      );
                    })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PullToRefresh>
    </div>
  );
}
