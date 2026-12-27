import { appStorage } from '@/lib/appStorage';
import { useState, useMemo, useEffect } from 'react';
import { Link } from '@/lib/router-compat';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getRegionalHistoryAndForecast,
  getNationalHistoryAndForecast,
  ForecastData,
  actualSeriesLabel,
} from '@/lib/carbonApi';
import { useCarbonData } from '@/hooks/useCarbonData';
import { useOctopusEnergy } from '@/hooks/useOctopusEnergy';
import { HistoryMetricsSummary } from '@/components/history/HistoryMetricsSummary';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

import {
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Brush,
} from 'recharts';
import { format, parseISO, subDays } from 'date-fns';
import { TrendingDown, TrendingUp, BarChart3, Info, X } from 'lucide-react';
import { classifyHistoryTrend } from '@/lib/historyTrend';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { getErrorInfo } from '@/lib/errorUtils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Skeleton } from '@/components/ui/skeleton';
import { SlowLoadingNotice } from '@/components/SlowLoadingNotice';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { createFadeUpVariants, stateTransition } from '@/lib/motion';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.03, delayChildren: 0.02 },
  },
};

const reducedContainerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
};

import { useHistoricalCarbon } from '@/hooks/useHistoricalCarbon';
import {
  formatLondonDayMonth,
  formatLondonSlotTime,
  londonDateKey,
  pickedDateKey,
} from '@/lib/londonTime';
import {
  averageForecast,
  historyYAxisMax,
  isNearZeroRange,
  toHistoryPoint,
} from '@/lib/historyChart';
import { IntensityScene } from '@/components/IntensityScene';
import { useAchievements } from '@/hooks/useAchievements';
import { useAppLocation } from '@/contexts/LocationContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { halfHourKey } from '@/lib/halfHour';

function RegionChip({
  region,
  className,
}: {
  region?: string | null | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-muted-foreground',
        className,
      )}
    >
      <span className="sr-only">Carbon intensity over time for </span>
      {region || 'National'}
    </span>
  );
}

export default function HistoryPage() {
  const shouldReduceMotion = useReducedMotion();
  const activeContainerVariants = shouldReduceMotion ? reducedContainerVariants : containerVariants;
  const itemVariants = useMemo(
    () => ({
      hidden: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 },
      show: {
        opacity: 1,
        y: 0,
        transition: shouldReduceMotion
          ? stateTransition
          : { type: 'spring' as const, stiffness: 380, damping: 28 },
      },
    }),
    [shouldReduceMotion],
  );
  const fadeUpVariants = useMemo(
    () => createFadeUpVariants(shouldReduceMotion),
    [shouldReduceMotion],
  );
  const { postcode } = useAppLocation();
  const {
    regionId,
    region,
    isLoading: isRegionLoading,
    isError: isRegionError,
    error: regionError,
  } = useCarbonData(postcode);
  const { footprint, isLinked, status: octopusStatus } = useOctopusEnergy();

  const [timeRange, setTimeRange] = useState<'24h' | '7d'>('7d');
  const [date, setDate] = useState<Date | undefined>(undefined); // If defined, we are in Time Machine mode
  const [showChartTip, setShowChartTip] = useState(
    () => !appStorage.getItem('history-chart-tip-seen'),
  );

  const dismissChartTip = () => {
    setShowChartTip(false);
    appStorage.setItem('history-chart-tip-seen', 'true');
  };

  // Standard History Query (Live/Recent)
  // keepPreviousData: 24h ↔ 7d must not unmount the chart for a skeleton (layout shift).
  const historyQuery = useQuery<ForecastData[]>({
    queryKey: ['history', regionId, timeRange],
    queryFn: () => {
      const now = new Date();
      const from = subDays(now, timeRange === '24h' ? 1 : 7).toISOString();
      const to = now.toISOString();

      if (regionId) {
        return getRegionalHistoryAndForecast(regionId, from, to);
      } else {
        return getNationalHistoryAndForecast(from, to);
      }
    },
    enabled: !date, // Only fetch if NOT in time machine mode
    placeholderData: keepPreviousData,
    refetchInterval: false,
    staleTime: 1000 * 60 * 30, // 30 mins
    gcTime: 1000 * 60 * 60, // 1 hour - keep in cache
  });

  // Time Machine Query
  const {
    data: historicalData,
    isLoading: isHistoricalLoading,
    isError: isHistoricalError,
  } = useHistoricalCarbon(date);

  // Determine which data to show
  const displayData = date ? historicalData : historyQuery.data || [];
  const isLoading = date ? isHistoricalLoading : historyQuery.isLoading;
  // Only the first paint (or a true empty fetch) may swap to skeletons — not range toggles.
  const showHistorySkeleton = isRegionLoading || (isLoading && (displayData?.length ?? 0) === 0);
  const isRangeRefreshing = !date && historyQuery.isFetching && historyQuery.isPlaceholderData;
  const isError = date ? isHistoricalError : historyQuery.isError;
  const error = date ? null : historyQuery.error; // Historical hook handles its own error retrieval if needed

  // Logic for "Vintage" mode - just a flag for now, could be passed to scene later

  const { unlock } = useAchievements();

  // Unlock Time Traveler achievement if using Time Machine
  useEffect(() => {
    if (date) {
      unlock('time_traveler');
    }
  }, [date, unlock]);

  const data = displayData;
  // Regional "actuals" are GridSense estimates (NESO publishes none), so say so.
  const actualLabel = actualSeriesLabel(data);

  // Calculate simple stats
  // Only half-hours that have a forecast count (missing ones are not 0).
  const avgIntensity = averageForecast(data) ?? 0;

  // Merge consumption data
  const chartData = useMemo(() => {
    // Match by half-hour instant, not by string (BH-91): NESO says "…T22:30Z",
    // the DB says "…T22:30:00+00:00". Same rule as the edge function.
    const byHalfHour = new Map<number, NonNullable<typeof footprint>['records'][number]>();
    for (const r of footprint?.records ?? []) {
      const key = halfHourKey(r.interval_start);
      if (key !== null) byHalfHour.set(key, r);
    }
    return data.map((item) => {
      const itemDate = parseISO(item.from);
      const slot = halfHourKey(item.from);
      const consumptionRecord = slot === null ? undefined : byHalfHour.get(slot);

      const { forecast, actual } = toHistoryPoint(item);
      return {
        time: item.from,
        forecast,
        actual,
        consumption: consumptionRecord ? consumptionRecord.consumption_kwh : null,
        carbonMass: consumptionRecord ? consumptionRecord.carbon_g : null,
        // 7d uses date-only ticks so label height stays stable vs 24h HH:mm.
        formattedTime:
          timeRange === '24h' ? formatLondonSlotTime(itemDate) : formatLondonDayMonth(itemDate),
      };
    });
  }, [data, footprint, timeRange]);

  const yAxisMax = useMemo(() => historyYAxisMax(chartData), [chartData]);
  const nearZeroRegion = !!regionId && isNearZeroRange(chartData);

  // Compute consumption stats if available
  const totalConsumption = useMemo(() => {
    return chartData.reduce((acc, curr) => acc + (curr.consumption || 0), 0);
  }, [chartData]);

  // Compute total carbon mass
  const totalCarbonMass = useMemo(() => {
    return chartData.reduce((acc, curr) => acc + (curr.carbonMass || 0), 0);
  }, [chartData]);

  const startVal = data[0]?.intensity.forecast || 0;
  const endVal = data[data.length - 1]?.intensity.forecast || 0;
  const trend = classifyHistoryTrend(startVal, endVal);

  const errorInfo = isRegionError || isError ? getErrorInfo(regionError || error) : null;

  return (
    // page-shell's min-height (100dvh) + bottom padding stacked on AppLayout's own
    // nav padding (main pb-28), so the page always scrolled past its last card.
    <div className="page-shell page-shell--fit" data-testid="history-page">
      <motion.div
        className="page-shell-inner space-y-6"
        variants={activeContainerVariants}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={itemVariants}>
          <PageHeader
            title={date ? 'Time Machine' : 'Grid History'}
            description={date ? `The grid on ${format(date, 'd MMMM yyyy')}` : undefined}
            actions={
              <div className="flex items-center gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={'outline'}
                      className={cn(
                        'justify-start text-left font-normal min-h-11',
                        !date && 'text-muted-foreground',
                      )}
                      aria-label={
                        date
                          ? `Viewing ${format(date, 'PPP')}. Pick a past date`
                          : 'Pick a past date'
                      }
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                      {date
                        ? format(date, 'd MMM')
                        : formatLondonDayMonth(new Date()).replace(/^0/, '')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={setDate}
                      disabled={(d) =>
                        pickedDateKey(d) > londonDateKey(new Date()) || d < new Date('1900-01-01')
                      }
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>

                {date && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDate(undefined)}
                    title="Back to today"
                    aria-label="Back to today"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            }
          />
          {!date && <RegionChip region={region} className="mt-2" />}
        </motion.div>

        <AnimatePresence mode="wait" initial={false}>
          {errorInfo ? (
            <motion.div
              key="error"
              variants={fadeUpVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stateTransition}
            >
              <ErrorState
                title={errorInfo.title}
                description={errorInfo.description}
                retry={() => (date ? window.location.reload() : historyQuery.refetch())}
              />
            </motion.div>
          ) : !postcode ? (
            <motion.div
              key="no-postcode"
              variants={fadeUpVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stateTransition}
            >
              <Card className="sheet-surface p-6 text-center space-y-3">
                <p>Add a postcode in Settings to see your region&apos;s history.</p>
                <Button asChild variant="outline" size="sm">
                  <Link to="/settings">Open Settings</Link>
                </Button>
              </Card>
            </motion.div>
          ) : showHistorySkeleton ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={stateTransition}
              className="space-y-4"
            >
              <SlowLoadingNotice active onRetry={() => void historyQuery.refetch()} />
              <div className="grid grid-cols-2 gap-4">
                <Card className="sheet-surface p-4">
                  <Skeleton className="h-3.5 w-1/3 mb-2" />
                  <Skeleton className="h-7 w-2/3" />
                </Card>
                <Card className="sheet-surface p-4">
                  <Skeleton className="h-3.5 w-1/3 mb-2" />
                  <Skeleton className="h-7 w-2/3" />
                </Card>
              </div>
              <Card className="sheet-surface p-4">
                <div className="flex items-center justify-between mb-4">
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-[300px] w-full rounded-lg" />
              </Card>
            </motion.div>
          ) : data.length === 0 ? (
            <motion.div
              key="empty"
              variants={fadeUpVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stateTransition}
            >
              <EmptyState
                icon={BarChart3}
                title="Nothing here yet"
                description="No history came back for this region on this day. Try another day."
                action={
                  date ? (
                    <Button variant="outline" onClick={() => setDate(undefined)}>
                      Back to today
                    </Button>
                  ) : undefined
                }
              />
            </motion.div>
          ) : (
            <motion.div
              key="content"
              // Variant labels (not an animate object) so the itemVariants children
              // below are driven to "show"; with an object they could stay at
              // opacity 0 and leave blank, scrollable space on the page.
              variants={activeContainerVariants}
              initial="hidden"
              animate="show"
              exit="hidden"
              className="space-y-4"
            >
              {showChartTip && isLinked && (
                <motion.div variants={itemVariants}>
                  <Card className="sheet-surface mb-4 bg-muted/30 border-dashed relative animate-in fade-in slide-in-from-top-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={dismissChartTip}
                      className="absolute top-2 right-2 min-h-11 min-w-11 p-1 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="Dismiss tip"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                    <div className="p-4 flex gap-3 pr-14">
                      <div className="p-2 bg-background rounded-full border shadow-sm h-fit">
                        <Info className="w-4 h-4 text-primary shrink-0" />
                      </div>
                      <div className="text-sm space-y-1">
                        {isLinked && (
                          <p className="text-muted-foreground leading-relaxed pt-1">
                            Yellow <span className="font-medium text-foreground">bars</span> are
                            your metered kWh. Usage under a dirty spike pulls your Green Score down,
                            so moving those loads to cleaner hours lifts it.
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              )}

              {/* Time Machine Scene Visualisation */}
              {date && data.length > 0 && (
                <motion.div variants={itemVariants}>
                  <Card className="sheet-surface overflow-hidden border-2 border-primary/20">
                    <div className="relative h-[200px] w-full">
                      <IntensityScene
                        intensity={avgIntensity}
                        index={data[Math.floor(data.length / 2)]?.intensity.index || 'moderate'}
                        generationMix={data[Math.floor(data.length / 2)]?.generationmix}
                        isVintage={true}
                        hasLiveReading={data.length > 0}
                        className="h-full"
                        style={{ height: '100%' }}
                      />
                      <div className="absolute top-2 left-2 bg-black/50 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-mono">
                        SNAPSHOT: {format(date, 'yyyy')}
                      </div>
                    </div>
                    <CardContent className="p-4 bg-muted/20">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-background rounded-full border">
                          {avgIntensity <
                          (historyQuery.data && historyQuery.data.length > 0
                            ? historyQuery.data.reduce(
                                (acc, curr) => acc + curr.intensity.forecast,
                                0,
                              ) / historyQuery.data.length
                            : 0) ? (
                            <TrendingDown className="w-5 h-5 text-green-600 animate-bounce" />
                          ) : (
                            <TrendingUp className="w-5 h-5 text-red-600 animate-bounce" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-sm">Time Travel Analysis</div>
                          <div className="text-xs text-muted-foreground">
                            This day was{' '}
                            <span className="font-bold text-foreground">
                              {Math.abs(
                                avgIntensity -
                                  Math.round(
                                    historyQuery.data && historyQuery.data.length > 0
                                      ? historyQuery.data.reduce(
                                          (acc, curr) => acc + curr.intensity.forecast,
                                          0,
                                        ) / historyQuery.data.length
                                      : avgIntensity,
                                  ),
                              )}{' '}
                              gCO2/kWh{' '}
                              {avgIntensity <
                              (historyQuery.data && historyQuery.data.length > 0
                                ? Math.round(
                                    historyQuery.data.reduce(
                                      (acc, curr) => acc + curr.intensity.forecast,
                                      0,
                                    ) / historyQuery.data.length,
                                  )
                                : avgIntensity)
                                ? 'cleaner'
                                : 'dirtier'}
                            </span>{' '}
                            than the current 7-day average.
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Stats Cards */}
              <HistoryMetricsSummary
                avgIntensity={avgIntensity}
                timeRange={timeRange}
                isLinked={isLinked}
                totalConsumption={totalConsumption}
                totalCarbonMass={totalCarbonMass}
                trend={trend}
                startVal={startVal}
                endVal={endVal}
                latestConsumption={octopusStatus?.latest_consumption}
              />

              {/* Chart */}
              <motion.div variants={itemVariants}>
                <Card className="sheet-surface p-4">
                  <CardHeader className="p-0 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle>{timeRange === '24h' ? '24-hour view' : '7-day view'}</CardTitle>
                        <div className="text-sm text-muted-foreground">
                          <div className="flex items-center gap-3 text-xs mt-1 flex-wrap">
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Forecast
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-green-500"></span>{' '}
                              {actualLabel === 'Estimate' ? 'Estimate (GridSense)' : 'Actual'}
                            </span>
                            {isLinked && (
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-yellow-400"></span> Usage
                                (kWh)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="relative flex bg-muted rounded-lg p-1">
                        {(['24h', '7d'] as const).map((range) => {
                          const active = timeRange === range;
                          return (
                            <Button
                              key={range}
                              variant="ghost"
                              onClick={() => setTimeRange(range)}
                              className={`relative z-10 min-h-11 px-4 py-1 text-xs rounded-md transition-colors hover:bg-transparent ${
                                active
                                  ? 'text-foreground font-medium'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {active && (
                                <motion.div
                                  layoutId="history-range-pill"
                                  className="absolute inset-0 bg-background shadow-sm rounded-md -z-10"
                                  transition={
                                    shouldReduceMotion
                                      ? { duration: 0.12 }
                                      : { type: 'spring' as const, stiffness: 380, damping: 30 }
                                  }
                                />
                              )}
                              {range}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </CardHeader>
                  <div className="sr-only">
                    <table
                      aria-label={`Carbon Intensity History for ${timeRange === '24h' ? '24 Hours' : '7 Days'}`}
                    >
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Forecast (gCO₂/kWh)</th>
                          <th>
                            {actualLabel === 'Estimate' ? 'GridSense estimate' : 'Actual'}{' '}
                            (gCO₂/kWh)
                          </th>
                          {isLinked && <th>Usage (kWh)</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {chartData.map((item, i) => (
                          <tr key={i}>
                            <td>{item.formattedTime}</td>
                            <td>{item.forecast ?? 'N/A'}</td>
                            <td>{item.actual ?? 'N/A'}</td>
                            {isLinked && <td>{item.consumption ?? 'N/A'}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* Reserved slot so the near-zero note appearing/disappearing doesn't shove the chart. */}
                  <div className="min-h-[2.5rem] px-6 pb-2" aria-live="polite">
                    {nearZeroRegion ? (
                      <p
                        className="text-xs text-muted-foreground"
                        data-testid="history-near-zero-note"
                      >
                        NESO's regional forecast for {region} stayed near 0 for most of this period,
                        because local power was almost all wind and nuclear.
                      </p>
                    ) : null}
                  </div>
                  <div
                    className={cn(
                      'h-[300px] w-full transition-opacity duration-200',
                      isRangeRefreshing && 'opacity-60',
                    )}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData}>
                        <defs>
                          <linearGradient id="colorForecast" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="hsl(var(--border))"
                        />
                        <XAxis
                          dataKey="formattedTime"
                          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={30}
                        />
                        <YAxis
                          yAxisId="left"
                          domain={[0, yAxisMax]}
                          allowDecimals={false}
                          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(val) => `${val} g`}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(val) => `${val}k`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                          labelFormatter={(label) => (
                            <span className="font-semibold text-foreground">{label}</span>
                          )}
                          formatter={(
                            value: number | string,
                            name: string,
                            props: { payload?: { carbonMass?: number | undefined } },
                          ) => {
                            if (name === actualLabel || name === 'Forecast')
                              return [`${value} gCO2/kWh`, name];
                            if (name === 'Usage (kWh)') {
                              const carbonMass = props.payload?.carbonMass;
                              return [
                                <div key="usage">
                                  <div>{value} kWh</div>
                                  {carbonMass && (
                                    <div className="text-yellow-600 font-bold mt-1">
                                      Total: {carbonMass} gCO2
                                    </div>
                                  )}
                                </div>,
                                '',
                              ];
                            }
                            return [value, name];
                          }}
                        />
                        {/* Energy Usage Bar */}
                        <Bar
                          yAxisId="right"
                          dataKey="consumption"
                          name="Usage (kWh)"
                          fill="hsl(var(--chart-3))"
                          opacity={0.6}
                          barSize={8}
                          radius={[2, 2, 0, 0]}
                        />
                        {/* Intensity Areas */}
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="forecast"
                          name="Forecast"
                          stroke="hsl(var(--chart-2))"
                          fillOpacity={1}
                          fill="url(#colorForecast)"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          connectNulls={false}
                        />
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="actual"
                          name={actualLabel}
                          stroke="hsl(var(--chart-1))"
                          fillOpacity={1}
                          fill="url(#colorActual)"
                          strokeWidth={2}
                          connectNulls={false}
                        />
                        {/* Interactive Brush for zooming/panning */}
                        <Brush
                          dataKey="formattedTime"
                          height={44}
                          stroke="hsl(var(--primary))"
                          fill="hsl(var(--muted))"
                          tickFormatter={() => ''}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
