import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInMinutes } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import {
  BatteryCharging,
  Clock,
  Zap,
  ArrowLeft,
  CheckCircle2,
  Calendar,
  TrendingUp,
  Leaf,
} from 'lucide-react';
import { useNavigate } from '@/lib/router-compat';
import { ensureAuthSession } from '@/lib/auth-utils';
import { AnimatePresence, motion } from 'framer-motion';
import { createFadeUpVariants, stateTransition } from '@/lib/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface ChargingSession {
  id: string;
  dispatch_type: string;
  start_time: string;
  end_time: string;
  charge_kwh: number | null;
  source: string | null;
  location: string | null;
  created_at: string;
  avg_intensity_gco2: number | null;
  carbon_used_g: number | null;
  carbon_saved_g: number | null;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 350, damping: 25 } },
};

function ChargingHistory() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const fadeUpVariants = createFadeUpVariants(shouldReduceMotion);

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['charging-history'],
    queryFn: async (): Promise<ChargingSession[]> => {
      const session = await ensureAuthSession();
      if (!session) return [];

      const { data, error } = await supabase
        .from('octopus_intelligent_dispatches')
        .select(
          'id, dispatch_type, start_time, end_time, charge_kwh, source, location, created_at, avg_intensity_gco2, carbon_used_g, carbon_saved_g',
        )
        .eq('dispatch_type', 'completed')
        .order('start_time', { ascending: false })
        .limit(100);

      if (error) throw error;
      return (data || []) as ChargingSession[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const totalEnergy = sessions?.reduce((sum, s) => sum + (s.charge_kwh || 0), 0) ?? 0;
  const totalSessions = sessions?.length ?? 0;
  const totalCarbonSavedG =
    sessions?.reduce(
      (sum, s) => sum + (s.carbon_saved_g && s.carbon_saved_g > 0 ? s.carbon_saved_g : 0),
      0,
    ) ?? 0;
  const totalCarbonSavedKg = totalCarbonSavedG / 1000;

  // Group sessions by date
  const groupedSessions = (sessions || []).reduce<Record<string, ChargingSession[]>>(
    (groups, session) => {
      const dateKey = format(new Date(session.start_time), 'yyyy-MM-dd');
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(session);
      return groups;
    },
    {},
  );

  const formatTime = (dateStr: string) => format(new Date(dateStr), 'HH:mm');
  const formatDateLabel = (dateKey: string) => {
    const date = new Date(dateKey);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    const yesterday = new Date(today.getTime() - 86400000);
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return format(date, 'EEEE d MMMM');
  };

  return (
    // No pb-24 here: AppLayout's <main> already reserves room for the bottom nav,
    // and the extra 96px let the page scroll past its last item (BH-77).
    <motion.div
      className="max-w-lg mx-auto px-4"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-3 py-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="hover:scale-105 transition-transform duration-200"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </Button>
        <div>
          <h1 className="text-xl font-bold">Charging History</h1>
          <p className="text-sm text-muted-foreground">Your past Octopus smart charges</p>
        </div>
      </motion.div>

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
            {[1, 2, 3].map((i) => (
              <Card
                key={i}
                className="p-4 bg-card border border-border shadow-sm flex items-center justify-between"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-4 h-4 rounded-full animate-shimmer" />
                    <Skeleton className="h-4 w-24 animate-shimmer" />
                  </div>
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-3 w-16 animate-shimmer" />
                    <Skeleton className="h-3 w-12 animate-shimmer" />
                  </div>
                </div>
                <div className="text-right space-y-2">
                  <Skeleton className="h-5 w-16 ml-auto animate-shimmer" />
                  <Skeleton className="h-3.5 w-12 ml-auto rounded-full animate-shimmer" />
                </div>
              </Card>
            ))}
          </motion.div>
        ) : totalSessions === 0 ? (
          <motion.div
            key="empty"
            variants={fadeUpVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={stateTransition}
          >
            <EmptyState
              icon={BatteryCharging}
              title="No charging sessions yet"
              description="When Octopus runs a smart charge for you, it'll show up here."
            />
          </motion.div>
        ) : (
          <motion.div
            key="content"
            variants={fadeUpVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={stateTransition}
          >
            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                transition={{ type: 'spring' as const, stiffness: 450, damping: 22 }}
              >
                <Card className="p-3 text-center h-full">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <BatteryCharging className="w-4 h-4" />
                    <span className="text-xs">Sessions</span>
                  </div>
                  <span className="text-2xl font-bold">{totalSessions}</span>
                </Card>
              </motion.div>
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                transition={{ type: 'spring' as const, stiffness: 450, damping: 22 }}
              >
                <Card className="p-3 text-center h-full">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <TrendingUp className="w-4 h-4" />
                    <span className="text-xs">Energy</span>
                  </div>
                  <span className="text-2xl font-bold">{totalEnergy.toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground ml-1">kWh</span>
                </Card>
              </motion.div>
              <motion.div
                whileHover={{ y: -2, scale: 1.02 }}
                transition={{ type: 'spring' as const, stiffness: 450, damping: 22 }}
              >
                <Card className="p-3 text-center h-full">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <Leaf className="w-4 h-4 text-primary" />
                    <span className="text-xs">CO₂ Saved</span>
                  </div>
                  <span className="text-2xl font-bold text-primary">
                    {totalCarbonSavedKg >= 1
                      ? totalCarbonSavedKg.toFixed(1)
                      : Math.round(totalCarbonSavedG)}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    {totalCarbonSavedKg >= 1 ? 'kg' : 'g'}
                  </span>
                </Card>
              </motion.div>
            </div>

            {/* Grouped Session List */}
            {Object.entries(groupedSessions).map(([dateKey, daySessions]) => (
              <motion.div key={dateKey} variants={itemVariants} className="mb-5">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {formatDateLabel(dateKey)}
                  </span>
                </div>
                <div className="space-y-2">
                  {daySessions.map((session) => {
                    const duration = differenceInMinutes(
                      new Date(session.end_time),
                      new Date(session.start_time),
                    );
                    const hours = Math.floor(duration / 60);
                    const mins = duration % 60;
                    const durationStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

                    return (
                      <motion.div
                        key={session.id}
                        whileHover={{ y: -1, scale: 1.01 }}
                        transition={{ type: 'spring' as const, stiffness: 450, damping: 22 }}
                      >
                        <Card className="p-3 shadow-sm hover:shadow-md transition-shadow duration-300">
                          <div className="flex items-center justify-between">
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 p-1.5 rounded-full bg-primary/10">
                                <Zap className="w-4 h-4 text-primary" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">
                                    {formatTime(session.start_time)} –{' '}
                                    {formatTime(session.end_time)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {durationStr}
                                  </span>
                                  {session.source && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      {session.source}
                                    </Badge>
                                  )}
                                </div>
                                {session.carbon_saved_g != null && session.carbon_saved_g > 0 && (
                                  <div className="flex items-center gap-1 mt-1">
                                    <Leaf className="w-3 h-3 text-primary" />
                                    <span className="text-xs text-primary font-medium">
                                      {session.carbon_saved_g >= 1000
                                        ? `${(session.carbon_saved_g / 1000).toFixed(1)} kg CO₂ saved`
                                        : `${Math.round(session.carbon_saved_g)} g CO₂ saved`}
                                    </span>
                                    {session.avg_intensity_gco2 != null && (
                                      <span className="text-[10px] text-muted-foreground">
                                        ({session.avg_intensity_gco2} gCO₂/kWh)
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="text-right flex items-center gap-2">
                              {session.charge_kwh != null && session.charge_kwh > 0 ? (
                                <span className="font-semibold text-sm">
                                  {session.charge_kwh.toFixed(1)} kWh
                                </span>
                              ) : (
                                <span
                                  className="text-xs text-muted-foreground"
                                  aria-label="No reading"
                                >
                                  n/a
                                </span>
                              )}
                              <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            ))}

            <div className="text-center text-xs text-muted-foreground mt-4">
              Showing last {totalSessions} sessions
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default ChargingHistory;
