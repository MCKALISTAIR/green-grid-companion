import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarCheck2, Check, Clock, Leaf, Trash2 } from 'lucide-react';
import { parseISO } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { stateTransition } from '@/lib/motion';
import { formatLondonTimeWithDay, formatLondonTime } from '@/lib/londonTime';
import { formatCo2Grams, type ScheduledRun, type ShiftSavingsSummary } from '@/lib/cleanSchedule';

interface CleanScheduleCardProps {
  runs: ScheduledRun[];
  summary: ShiftSavingsSummary;
  onComplete: (id: string) => void;
  onRemove: (id: string) => void;
}

function getRunPhase(run: ScheduledRun, nowMs: number): 'upcoming' | 'active' | 'ready' {
  const startMs = Date.parse(run.startTime);
  const endMs = Date.parse(run.endTime);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 'upcoming';
  if (nowMs >= endMs) return 'ready';
  if (nowMs >= startMs) return 'active';
  return 'upcoming';
}

export function CleanScheduleCard({ runs, summary, onComplete, onRemove }: CleanScheduleCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const scheduled = runs.filter((r) => r.status === 'scheduled');
  const nowMs = Date.now();

  if (scheduled.length === 0 && summary.completedCount === 0) {
    return null;
  }

  return (
    <motion.section
      aria-label="Clean Schedule"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={stateTransition}
      className="space-y-3"
    >
      {summary.completedCount > 0 && (
        <Card
          data-testid="shift-savings-summary"
          className="sheet-surface p-4 border-primary/20 bg-primary/5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Leaf className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Personal shift savings</p>
              <p className="text-base font-bold text-foreground truncate">
                {formatCo2Grams(summary.totalGramsSaved)} saved
              </p>
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 bg-background/70">
            {summary.completedCount} {summary.completedCount === 1 ? 'run' : 'runs'} shifted
          </Badge>
        </Card>
      )}

      {scheduled.length > 0 && (
        <Card className="sheet-surface p-4 space-y-3" data-testid="clean-schedule-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-primary" aria-hidden="true" />
              Scheduled clean runs
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">{scheduled.length}</span>
          </div>

          <div className="space-y-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {scheduled.map((run) => {
                const phase = getRunPhase(run, nowMs);
                const startLabel = formatLondonTimeWithDay(parseISO(run.startTime));
                const endLabel = formatLondonTime(parseISO(run.endTime));

                return (
                  <motion.div
                    key={run.id}
                    layout={!shouldReduceMotion}
                    initial={
                      shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -12, scale: 0.97 }}
                    transition={stateTransition}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 p-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {run.applianceName}
                        </span>
                        <Badge
                          variant={phase === 'ready' ? 'default' : 'secondary'}
                          className="text-[10px] px-2 py-0"
                        >
                          {phase === 'active'
                            ? 'Running now'
                            : phase === 'ready'
                              ? 'Ready to log'
                              : 'Upcoming'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {startLabel} – {endLabel}
                        </span>
                        {run.reminderSet && (
                          <span className="inline-flex items-center gap-1 text-primary font-medium">
                            <Bell className="w-3 h-3" aria-hidden="true" />
                            15m reminder
                          </span>
                        )}
                        {run.estimatedGramsSaved > 0 && (
                          <span className="text-green-700 dark:text-green-400 font-medium">
                            ~{formatCo2Grams(run.estimatedGramsSaved)} saved
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant={phase === 'ready' ? 'default' : 'outline'}
                        className="min-h-11 px-3"
                        onClick={() => onComplete(run.id)}
                        aria-label={`Mark ${run.applianceName} run as done`}
                      >
                        <Check className="w-4 h-4 mr-1" aria-hidden="true" />
                        Done
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="min-h-11 min-w-11 text-muted-foreground hover:text-destructive"
                        onClick={() => onRemove(run.id)}
                        aria-label={`Remove ${run.applianceName} from schedule`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </Card>
      )}
    </motion.section>
  );
}
