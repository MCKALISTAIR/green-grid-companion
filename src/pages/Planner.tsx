import { createPortal } from 'react-dom';
import { appStorage } from '@/lib/appStorage';
import { useState, useEffect, useMemo } from 'react';
import { useCarbonData } from '@/hooks/useCarbonData';
import { useSettings } from '@/hooks/useSettings';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { createFadeUpVariants, easeOutExpo, stateTransition } from '@/lib/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useHaptics } from '@/hooks/useHaptics';
import { ErrorActionButton, ErrorStateCard } from '@/components/errors/ErrorStateCard';
import { PLANNER_ERROR_COPY } from '@/lib/voice/errorStatesCopy';
import { readTone } from '@/lib/tone';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
  ResponsiveDialogFooter,
} from '@/components/ui/responsive-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertTriangle,
  WashingMachine,
  Car,
  Utensils,
  Zap,
  Plus,
  PenLine,
  Leaf,
} from 'lucide-react';
import {} from '@/lib/carbonApi';
import { LocalNotifications } from '@capacitor/local-notifications';
import { cleanWindowReminderId } from '@/lib/notificationIds';
import { parseISO, subMinutes, isFuture } from 'date-fns';
import {
  DEADLINE_PRESETS,
  addScheduledRun,
  isStartAlreadyScheduled,
  completeScheduledRun,
  computeShiftSavingsSummary,
  finishByHorizonHours,
  formatCo2Grams,
  loadScheduledRuns,
  markScheduledRunReminder,
  nextDeadlineForTime,
  removeScheduledRun,
  type ScheduledRun,
} from '@/lib/cleanSchedule';
import { CleanScheduleCard } from '@/components/planner/CleanScheduleCard';
import { PlannerForecastStrip } from '@/components/planner/PlannerForecastStrip';
import {
  planLoad,
  describeSpan,
  roundPercent,
  describeAnyTime,
  isAnyTimePlan,
  MISSING_SLOTS_NOTE,
  MISSING_DATA_TITLE,
  MISSING_DATA_DETAIL,
} from '@/lib/nowOrWait';
import { formatLondonTime, formatLondonTimeWithDay } from '@/lib/londonTime';
import { PullToRefresh } from '@/components/PullToRefresh';
import { Skeleton } from '@/components/ui/skeleton';
import { SlowLoadingNotice } from '@/components/SlowLoadingNotice';
import { plannerLiveIntensity, plannerDuration } from '@/lib/plannerLive';

import { toast } from 'sonner';
import { Bell, CalendarPlus, Check } from 'lucide-react';
import { logger } from '@/lib/logger';
import { PageHeader } from '@/components/layout/PageHeader';

const DEFAULT_APPLIANCES = [
  { id: 'ev', name: 'EV Charge', icon: Car, power: 7.4, duration: 4, label: '4h' },
  {
    id: 'washing',
    name: 'Washing',
    icon: WashingMachine,
    power: 1.0,
    duration: 2,
    label: '2h',
  },
  { id: 'dish', name: 'Dishwasher', icon: Utensils, power: 1.5, duration: 2, label: '2h' },
  { id: 'dryer', name: 'Dryer', icon: Zap, power: 2.5, duration: 1, label: '1h' },
];

// Copy cut: tiles show duration only; the programme name stays for screen readers.
const PROGRAMME: Record<string, string> = {
  ev: 'Full charge',
  washing: 'Eco cycle',
  dish: 'Auto',
  dryer: 'Cotton',
};

import { useAppLocation } from '@/contexts/LocationContext';
import { EstimateDisclaimer } from '@/components/attribution/EstimateDisclaimer';

export default function Planner() {
  const { settings, updateSetting } = useSettings();
  const [customEvent, setCustomEvent] = useState(() => {
    const saved = appStorage.getItem('planner-custom-event');
    return saved ? JSON.parse(saved) : { name: '', duration: '1', power: '1.0' };
  });

  useEffect(() => {
    if (settings.customEvent) {
      setCustomEvent(settings.customEvent);
    }
  }, [settings.customEvent]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return !appStorage.getItem('planner-onboarding-seen');
  });

  const shouldReduceMotion = useReducedMotion();
  const { selection } = useHaptics();
  const resultVariants = useMemo(
    () => createFadeUpVariants(shouldReduceMotion, 10),
    [shouldReduceMotion],
  );
  const { postcode } = useAppLocation();
  const { forecast, intensity, hasReading, lastUpdated, refetch, isLoading, isError } =
    useCarbonData(postcode);
  // useCarbonData reports 0 until a live reading arrives; don't treat that as a reading.
  const liveIntensity = plannerLiveIntensity(intensity, { isLoading, isError, hasReading });

  const dismissOnboarding = () => {
    setShowOnboarding(false);
    appStorage.setItem('planner-onboarding-seen', 'true');
  };

  // Build dynamic appliance list including custom appliances
  const APPLIANCES = useMemo(() => {
    const appliances = [...DEFAULT_APPLIANCES];

    // Add saved custom appliance if exists
    const savedCustom = settings.customAppliance;
    if (savedCustom) {
      appliances.unshift({
        id: 'custom',
        name: savedCustom.name,
        icon: PenLine,
        power: savedCustom.power,
        duration: plannerDuration(savedCustom.duration),
        label: `Custom (${plannerDuration(savedCustom.duration)}h)`,
      });
    }

    return appliances;
  }, [settings.customAppliance]);

  const [selectedAppliance, setSelectedAppliance] = useState(APPLIANCES[0]);
  const [finishBy, setFinishBy] = useState<string>('any');
  const [customFinishBy, setCustomFinishBy] = useState<string>('07:45');
  const [scheduledRuns, setScheduledRuns] = useState<ScheduledRun[]>(() => loadScheduledRuns());

  const deadlineDate = useMemo(() => {
    if (finishBy === 'any') return null;
    if (finishBy === 'custom') return nextDeadlineForTime(customFinishBy);
    return nextDeadlineForTime(finishBy);
  }, [finishBy, customFinishBy]);
  const shiftSummary = useMemo(() => computeShiftSavingsSummary(scheduledRuns), [scheduledRuns]);

  // Load saved custom appliance if it exists
  useEffect(() => {
    if (settings.customAppliance) {
      const saved = settings.customAppliance;
      const customAppliance = {
        id: 'custom',
        name: saved.name,
        icon: PenLine,
        power: saved.power,
        duration: plannerDuration(saved.duration),
        label: `Custom (${plannerDuration(saved.duration)}h)`,
      };
      setSelectedAppliance(customAppliance);
    }
  }, [settings.customAppliance]);

  const handleCustomSubmit = () => {
    const duration = plannerDuration(customEvent.duration);
    const power = parseFloat(customEvent.power) || 1.0;
    const name = customEvent.name || 'My appliance';

    const customAppliance = {
      id: 'custom',
      name: name,
      icon: PenLine,
      power: power,
      duration: duration,
      label: `Custom (${duration}h)`,
    };

    // Save to settings (which syncs to localStorage and Supabase)
    updateSetting('customEvent', { ...customEvent, duration: String(duration) });
    updateSetting('customAppliance', {
      name: customAppliance.name,
      power: customAppliance.power,
      duration: customAppliance.duration,
      label: customAppliance.label,
    });

    setSelectedAppliance(customAppliance);
    setIsDialogOpen(false);
  };

  // One shared engine with the home card, so both give the same kind of answer.
  const horizonHours = finishByHorizonHours(deadlineDate, selectedAppliance!.duration);
  const plan = planLoad({
    forecast,
    liveIntensity,
    // A stale live reading must never give "Now" (BH-59).
    ...(liveIntensity !== null ? { liveFrom: lastUpdated ?? null } : {}),
    slots: Math.ceil(selectedAppliance!.duration * 2),
    horizonHours,
  });
  const bestSlot =
    plan.action === 'check_forecast'
      ? null
      : plan.action === 'wait' && plan.best
        ? { startTime: plan.best.start.toISOString(), avgIntensity: plan.best.avg }
        : null;
  const startNow = plan.action === 'use_now';
  const savings =
    plan.action === 'wait'
      ? Math.round(plan.gramsCleaner * selectedAppliance!.power * selectedAppliance!.duration)
      : 0;

  const currentSlotStartIso = bestSlot
    ? bestSlot.startTime
    : startNow
      ? new Date().toISOString()
      : null;
  const isCurrentSlotScheduled =
    currentSlotStartIso !== null &&
    isStartAlreadyScheduled(scheduledRuns, selectedAppliance!.id, currentSlotStartIso);

  const handleScheduleRun = () => {
    if (!currentSlotStartIso || isCurrentSlotScheduled) return;
    const startMs = Date.parse(currentSlotStartIso);
    const endIso = new Date(startMs + selectedAppliance!.duration * 3_600_000).toISOString();
    selection();
    setScheduledRuns((prev) =>
      addScheduledRun(prev, {
        applianceId: selectedAppliance!.id,
        applianceName: selectedAppliance!.name,
        startTime: currentSlotStartIso,
        endTime: endIso,
        durationHours: selectedAppliance!.duration,
        powerKw: selectedAppliance!.power,
        estimatedGramsSaved: savings,
        avgIntensity: bestSlot ? bestSlot.avgIntensity : (plan.nowAvg ?? 0),
      }),
    );
    toast.success(`${selectedAppliance!.name} added to your clean schedule`);
  };

  const handleCompleteRun = (id: string) => {
    const run = scheduledRuns.find((r) => r.id === id);
    selection();
    setScheduledRuns((prev) => completeScheduledRun(prev, id));
    if (run && run.estimatedGramsSaved > 0) {
      toast.success(`Nice one! Logged ~${formatCo2Grams(run.estimatedGramsSaved)} saved`);
    } else {
      toast.success('Run logged to your clean schedule');
    }
  };

  const handleRemoveRun = (id: string) => {
    const run = scheduledRuns.find((r) => r.id === id);
    selection();
    setScheduledRuns((prev) => removeScheduledRun(prev, id));
    if (run?.reminderNotificationId !== undefined) {
      void LocalNotifications.cancel({
        notifications: [{ id: run.reminderNotificationId }],
      }).catch(() => {
        /* ignore on web/unsupported */
      });
    }
  };

  const scheduleReminder = async () => {
    if (!bestSlot) return;

    try {
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== 'granted') {
        toast.error('Notifications are off for GridSense');
        return;
      }

      const startDate = parseISO(bestSlot.startTime);
      // Schedule 15 minutes before
      const notificationTime = subMinutes(startDate, 15);

      if (!isFuture(notificationTime)) {
        toast.error("That's too soon for a reminder.");
        return;
      }

      const notificationId = cleanWindowReminderId(startDate);
      await LocalNotifications.schedule({
        notifications: [
          {
            title: `${selectedAppliance!.name} in 15 minutes`,
            body: `Start your ${selectedAppliance!.name} in 15 minutes to catch the cleanest window.`,
            id: notificationId,
            schedule: { at: notificationTime },
            actionTypeId: '',
            extra: null,
          },
        ],
      });

      setScheduledRuns((prev) =>
        markScheduledRunReminder(prev, selectedAppliance!.id, bestSlot.startTime, notificationId),
      );
      toast.success(`Reminder set for ${formatLondonTime(notificationTime)}`);
    } catch (error) {
      logger.error('Failed to schedule power planner notification', { error });
      toast.error("Couldn't set the reminder");
    }
  };

  return (
    <div className="page-shell page-shell--fit">
      <PullToRefresh
        onRefresh={async () => {
          await refetch();
        }}
      >
        <div className="page-shell-inner space-y-6">
          <PageHeader title="Power Planner" />

          {showOnboarding && <p className="text-sm text-muted-foreground">Tap an appliance</p>}

          <div className="grid grid-cols-2 gap-3">
            {APPLIANCES.map((app) => (
              <Button
                key={app.id}
                variant={selectedAppliance!.id === app.id ? 'default' : 'outline'}
                className="h-auto py-4 flex flex-col gap-2 relative overflow-hidden transition-all duration-200"
                onClick={() => {
                  selection();
                  setSelectedAppliance(app);
                  dismissOnboarding();
                }}
                aria-label={`${app.name}, ${PROGRAMME[app.id] ? `${PROGRAMME[app.id]}, ` : ''}${app.duration} hours`}
              >
                <motion.div
                  key={selectedAppliance!.id === app.id ? 'active' : 'idle'}
                  animate={
                    selectedAppliance!.id === app.id && !shouldReduceMotion
                      ? { scale: [1, 1.15, 1], y: [0, -3, 0] }
                      : {}
                  }
                  transition={{ type: 'tween', duration: 0.35, ease: 'easeInOut' }}
                >
                  <app.icon
                    className={`w-8 h-8 ${selectedAppliance!.id === app.id ? 'text-primary-foreground' : 'text-primary'}`}
                  />
                </motion.div>
                <div className="text-center">
                  <div className="font-semibold">{app.name}</div>
                  <div className="text-[12px] opacity-90 font-normal">{app.label}</div>
                </div>
              </Button>
            ))}

            {/* Custom Event Button */}
            <ResponsiveDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <ResponsiveDialogTrigger asChild>
                <Button
                  variant={selectedAppliance!.id === 'custom' ? 'default' : 'outline'}
                  className={`h-auto py-4 flex flex-col gap-2 border-dashed ${APPLIANCES.length % 2 === 0 ? 'col-span-2' : ''}`}
                  aria-label={
                    selectedAppliance!.id === 'custom'
                      ? `${selectedAppliance!.name}, tap to edit`
                      : 'Add your own appliance'
                  }
                  onClick={() => {
                    // If already active, just reopen edit? or select?
                    // Let's open dialog always on click for now to allow editing
                  }}
                >
                  <Plus
                    className={`w-8 h-8 ${selectedAppliance!.id === 'custom' ? 'text-primary-foreground' : 'text-primary'}`}
                  />
                  <div className="text-center">
                    <div className="font-semibold">
                      {selectedAppliance!.id === 'custom' ? selectedAppliance!.name : 'Custom'}
                    </div>
                    {selectedAppliance!.id === 'custom' && (
                      <div className="text-[12px] opacity-90 font-normal">Tap to edit</div>
                    )}
                  </div>
                </Button>
              </ResponsiveDialogTrigger>
              <ResponsiveDialogContent className="sm:max-w-md top-[20%] translate-y-0">
                <ResponsiveDialogHeader>
                  <ResponsiveDialogTitle>Add your own appliance</ResponsiveDialogTitle>
                </ResponsiveDialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g. Slow cooker"
                      value={customEvent.name}
                      onChange={(e) => setCustomEvent({ ...customEvent, name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="duration">How long (hours)</Label>
                      <Input
                        id="duration"
                        type="number"
                        step="0.5"
                        value={customEvent.duration}
                        onChange={(e) =>
                          setCustomEvent({ ...customEvent, duration: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="power">Power (kW)</Label>
                      <Input
                        id="power"
                        type="number"
                        step="0.1"
                        value={customEvent.power}
                        onChange={(e) => setCustomEvent({ ...customEvent, power: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <ResponsiveDialogFooter className="sm:justify-start">
                  <Button type="button" onClick={handleCustomSubmit} className="w-full">
                    Find the best time
                  </Button>
                </ResponsiveDialogFooter>
              </ResponsiveDialogContent>
            </ResponsiveDialog>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Done by</p>
            <div
              role="radiogroup"
              aria-label="Finish by time"
              className="relative flex p-1 bg-muted/80 rounded-xl border border-border/40 overflow-x-auto"
            >
              {DEADLINE_PRESETS.map((preset) => {
                const active = finishBy === preset.id;
                return (
                  <Button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    variant="ghost"
                    onClick={() => {
                      selection();
                      setFinishBy(preset.id);
                    }}
                    className={`relative z-10 flex-1 min-w-fit min-h-11 px-2.5 text-xs rounded-lg transition-colors hover:bg-transparent ${
                      active
                        ? 'text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="planner-deadline-pill"
                        className="absolute inset-0 bg-background shadow-sm rounded-lg -z-10"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0.12 }
                            : { type: 'spring' as const, stiffness: 380, damping: 30 }
                        }
                      />
                    )}
                    {preset.label}
                  </Button>
                );
              })}
              <Button
                type="button"
                role="radio"
                aria-checked={finishBy === 'custom'}
                variant="ghost"
                onClick={() => {
                  selection();
                  setFinishBy('custom');
                }}
                className={`relative z-10 flex-1 min-w-fit min-h-11 px-2.5 text-xs rounded-lg transition-colors hover:bg-transparent ${
                  finishBy === 'custom'
                    ? 'text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {finishBy === 'custom' && (
                  <motion.div
                    layoutId="planner-deadline-pill"
                    className="absolute inset-0 bg-background shadow-sm rounded-lg -z-10"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.12 }
                        : { type: 'spring' as const, stiffness: 380, damping: 30 }
                    }
                  />
                )}
                Custom
              </Button>
            </div>
            {finishBy === 'custom' && (
              <div className="flex items-center gap-2 pt-1">
                <Label htmlFor="custom-finish-by" className="text-xs text-muted-foreground">
                  Finish by
                </Label>
                <Input
                  id="custom-finish-by"
                  type="time"
                  value={customFinishBy}
                  onChange={(e) => setCustomFinishBy(e.target.value)}
                  className="h-9 w-32 text-xs"
                />
              </div>
            )}
          </div>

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
                <SlowLoadingNotice active onRetry={() => void refetch()} />
                <Card className="sheet-surface p-6 space-y-6">
                  <div className="flex items-center justify-between pb-2 border-b border-muted">
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-8 w-2/3" />
                    </div>
                    <Skeleton className="w-10 h-10 rounded-full" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-muted/10 rounded-xl space-y-2">
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-5 w-3/4" />
                    </div>
                    <div className="p-3 bg-muted/10 rounded-xl space-y-2">
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-5 w-3/4" />
                    </div>
                  </div>
                  <Skeleton className="h-10 w-full rounded-xl" />
                </Card>
              </motion.div>
            ) : isError ? (
              // Design state 6: the picker and selection stay; the error lives in the
              // result card only.
              <motion.div
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={stateTransition}
              >
                <ErrorStateCard
                  testId="planner-error"
                  role="alert"
                  tint="amber"
                  icon={AlertTriangle}
                  title={PLANNER_ERROR_COPY.title}
                  body={PLANNER_ERROR_COPY.body(selectedAppliance!.name, readTone())}
                  actions={[{ label: PLANNER_ERROR_COPY.action, onClick: () => void refetch() }]}
                />
                {/* Short screens (320x568): a sticky Retry above the dock so the primary
                    action is on screen without scrolling. Portalled: a transformed
                    ancestor (pull-to-refresh) would otherwise trap position: fixed. */}
                {createPortal(
                  <div
                    data-testid="planner-error-sticky"
                    style={{
                      bottom:
                        'calc(var(--bottom-nav-height) + var(--bottom-nav-gap) + var(--bottom-safe-area) + 28px + 8px)',
                    }}
                    className="fixed inset-x-4 z-30 flex items-center justify-between gap-3 rounded-[20px] border border-border/60 bg-white p-2 pl-4 shadow-lg dark:bg-card [@media(min-height:701px)]:hidden"
                  >
                    <span className="text-sm font-bold text-foreground">
                      {PLANNER_ERROR_COPY.title}
                    </span>
                    <ErrorActionButton
                      label={PLANNER_ERROR_COPY.action}
                      onClick={() => void refetch()}
                    />
                  </div>,
                  document.body,
                )}
                {/* Room under the fixed short-screen Retry, so the last content can scroll clear of it. */}
                <div aria-hidden="true" className="h-[54px] [@media(min-height:701px)]:hidden" />
              </motion.div>
            ) : startNow ? (
              <motion.div
                key={selectedAppliance!.id + '-now'}
                variants={resultVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.24, ease: easeOutExpo }}
              >
                <Card className="sheet-surface p-6 space-y-4 border-primary/20 bg-primary/5 text-center">
                  <div className="space-y-2">
                    <h2 className="text-lg font-medium text-muted-foreground">Best time to run</h2>
                    <p className="text-3xl font-bold text-foreground">
                      {isAnyTimePlan(plan) ? 'Any time' : 'Now'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {isAnyTimePlan(plan) ? (
                        describeAnyTime(plan)
                      ) : (
                        <>
                          {plan.reason === 'small_gain'
                            ? `It won't get much cleaner in ${describeSpan(plan.coveredHours)}.`
                            : `It won't get any cleaner in ${describeSpan(plan.coveredHours)}.`}
                          {plan.nowAvg !== null &&
                            ` Starting now averages around ${plan.nowAvg} gCO₂/kWh.`}
                        </>
                      )}
                      {plan.missingSlots > 0 && ` ${MISSING_SLOTS_NOTE}`}
                    </p>
                  </div>

                  {currentSlotStartIso && (
                    <PlannerForecastStrip
                      forecast={forecast}
                      windowStartIso={currentSlotStartIso}
                      durationHours={selectedAppliance!.duration}
                      deadlineDate={deadlineDate}
                    />
                  )}

                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={handleScheduleRun}
                    disabled={isCurrentSlotScheduled}
                  >
                    {isCurrentSlotScheduled ? (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Scheduled
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="w-4 h-4 mr-2" />
                        Add to clean schedule
                      </>
                    )}
                  </Button>
                </Card>
              </motion.div>
            ) : bestSlot ? (
              <motion.div
                key={selectedAppliance!.id + '-' + bestSlot.startTime}
                variants={resultVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.24, ease: easeOutExpo }}
              >
                <Card className="sheet-surface p-6 space-y-4 border-primary/20 bg-primary/5">
                  <div className="text-center space-y-1">
                    <h2 className="text-lg font-medium text-muted-foreground">Best time to run</h2>
                    <p className="text-3xl font-bold text-foreground">
                      {formatLondonTimeWithDay(parseISO(bestSlot.startTime))}
                    </p>
                    <p className="text-sm text-green-700 dark:text-green-400 font-medium">
                      Around {roundPercent(plan.percentCleaner)}% cleaner ({plan.nowAvg} to{' '}
                      {bestSlot.avgIntensity} gCO₂/kWh)
                    </p>
                    {plan.missingSlots > 0 && (
                      <p className="text-sm text-muted-foreground">{MISSING_SLOTS_NOTE}</p>
                    )}
                  </div>

                  <PlannerForecastStrip
                    forecast={forecast}
                    windowStartIso={bestSlot.startTime}
                    durationHours={selectedAppliance!.duration}
                    deadlineDate={deadlineDate}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Button
                      className="w-full"
                      variant={isCurrentSlotScheduled ? 'outline' : 'default'}
                      onClick={handleScheduleRun}
                      disabled={isCurrentSlotScheduled}
                    >
                      {isCurrentSlotScheduled ? (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Scheduled
                        </>
                      ) : (
                        <>
                          <CalendarPlus className="w-4 h-4 mr-2" />
                          Schedule run
                        </>
                      )}
                    </Button>
                    <Button className="w-full" variant="secondary" onClick={scheduleReminder}>
                      <Bell className="w-4 h-4 mr-2" />
                      Remind me 15m before
                    </Button>
                  </div>

                  {savings > 0 && (
                    <div className="bg-background/50 rounded-lg p-4 text-center">
                      <p className="text-sm text-muted-foreground">Compared with starting now</p>
                      <p className="text-xl font-bold text-green-700 dark:text-green-400 flex items-center justify-center gap-1">
                        <Leaf className="w-5 h-5" />
                        Save about {savings}g CO₂
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {selectedAppliance!.power} kW for {selectedAppliance!.duration}h, using the
                        forecast averages.
                      </p>
                      <EstimateDisclaimer className="mt-1" />
                    </div>
                  )}
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="no-data"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={stateTransition}
              >
                <Card className="sheet-surface p-6 space-y-3">
                  <p className="font-medium text-foreground">
                    {plan.reason === 'stale_data'
                      ? 'Waiting for fresh data'
                      : plan.reason === 'missing_data'
                        ? MISSING_DATA_TITLE
                        : 'No forecast yet'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {plan.reason === 'stale_data'
                      ? "This reading is out of date, so we can't pick a time yet. Pull to refresh."
                      : plan.reason === 'missing_data'
                        ? `${MISSING_DATA_DETAIL} Pull to refresh, or try again later.`
                        : 'We need the forecast to find your best time. Pull to refresh, or check your connection.'}
                  </p>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          <CleanScheduleCard
            runs={scheduledRuns}
            summary={shiftSummary}
            onComplete={handleCompleteRun}
            onRemove={handleRemoveRun}
          />
        </div>
      </PullToRefresh>
    </div>
  );
}
