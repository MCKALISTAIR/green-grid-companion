import { appStorage } from '@/lib/appStorage';

export interface ScheduledRun {
  id: string;
  applianceId: string;
  applianceName: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  powerKw: number;
  estimatedGramsSaved: number;
  avgIntensity: number;
  status: 'scheduled' | 'completed';
  completedAt?: string | undefined;
  reminderSet?: boolean | undefined;
  reminderNotificationId?: number | undefined;
}

export interface ShiftSavingsSummary {
  completedCount: number;
  totalGramsSaved: number;
  weekGramsSaved: number;
}

const STORAGE_KEY = 'gridsense-clean-schedule-v1';
const MAX_STORED_RUNS = 60;
const WEEK_MS = 7 * 24 * 60 * 60_000;

export const DEADLINE_PRESETS = [
  { id: 'any', label: 'Any time', time: null },
  { id: '07:00', label: '07:00', time: '07:00' },
  { id: '09:00', label: '09:00', time: '09:00' },
  { id: '18:00', label: '18:00', time: '18:00' },
  { id: '22:00', label: '22:00', time: '22:00' },
] as const;

/**
 * Resolve an `HH:MM` wall-clock time to the next upcoming Date
 * (today if still in the future, otherwise tomorrow).
 */
export function nextDeadlineForTime(timeHHMM: string, now: Date = new Date()): Date | null {
  const match = /^(\d{2}):(\d{2})$/.exec(timeHHMM.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  const target = new Date(now);
  target.setHours(hours, minutes, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

/**
 * Convert a "Finish by" deadline into `horizonHours` for `planLoad`.
 * Because `planLoad`'s horizon constrains the *start* time, we subtract
 * `durationHours` from the remaining time until the deadline.
 */
export function finishByHorizonHours(
  deadline: Date | null | undefined,
  durationHours: number,
  now: Date = new Date(),
): number | null {
  if (!deadline) return null;
  const remainingHours = (deadline.getTime() - now.getTime()) / 3_600_000;
  return Math.max(0, remainingHours - Math.max(0, durationHours));
}

export function loadScheduledRuns(): ScheduledRun[] {
  try {
    const raw = appStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is ScheduledRun =>
        typeof r === 'object' &&
        r !== null &&
        typeof r.id === 'string' &&
        typeof r.applianceName === 'string' &&
        typeof r.startTime === 'string' &&
        typeof r.endTime === 'string',
    );
  } catch {
    return [];
  }
}

export function saveScheduledRuns(runs: ScheduledRun[]): ScheduledRun[] {
  const trimmed = runs.slice(0, MAX_STORED_RUNS);
  try {
    appStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage quota or private mode: keep in-memory state working.
  }
  return trimmed;
}

/**
 * True when a scheduled run of this appliance already covers `startTime`:
 * the same start, or a start that falls inside that run's window. A "start now"
 * run has a fresh timestamp on every tap, so an exact match alone never catches it.
 */
export function isStartAlreadyScheduled(
  runs: ScheduledRun[],
  applianceId: string,
  startTime: string,
): boolean {
  const startMs = Date.parse(startTime);
  return runs.some((r) => {
    if (r.status !== 'scheduled' || r.applianceId !== applianceId) return false;
    if (r.startTime === startTime) return true;
    const runStart = Date.parse(r.startTime);
    const runEnd = Date.parse(r.endTime);
    if (!Number.isFinite(startMs) || !Number.isFinite(runStart) || !Number.isFinite(runEnd)) {
      return false;
    }
    return startMs >= runStart && startMs < runEnd;
  });
}

export function addScheduledRun(
  runs: ScheduledRun[],
  input: Omit<ScheduledRun, 'id' | 'status'>,
): ScheduledRun[] {
  // Avoid adding the same appliance twice for a start it is already scheduled to cover.
  const duplicate = isStartAlreadyScheduled(runs, input.applianceId, input.startTime);
  if (duplicate) return runs;

  const id = `${input.applianceId}-${Date.parse(input.startTime) || Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const next: ScheduledRun[] = [{ ...input, id, status: 'scheduled' }, ...runs];
  return saveScheduledRuns(next);
}

export function completeScheduledRun(
  runs: ScheduledRun[],
  id: string,
  now: Date = new Date(),
): ScheduledRun[] {
  const next = runs.map((r) =>
    r.id === id ? { ...r, status: 'completed' as const, completedAt: now.toISOString() } : r,
  );
  return saveScheduledRuns(next);
}

export function removeScheduledRun(runs: ScheduledRun[], id: string): ScheduledRun[] {
  return saveScheduledRuns(runs.filter((r) => r.id !== id));
}

export function markScheduledRunReminder(
  runs: ScheduledRun[],
  applianceId: string,
  startTime: string,
  notificationId: number,
): ScheduledRun[] {
  const next = runs.map((r) =>
    r.status === 'scheduled' && r.applianceId === applianceId && r.startTime === startTime
      ? { ...r, reminderSet: true, reminderNotificationId: notificationId }
      : r,
  );
  return saveScheduledRuns(next);
}

export function computeShiftSavingsSummary(
  runs: ScheduledRun[],
  now: Date = new Date(),
): ShiftSavingsSummary {
  const weekCutoff = now.getTime() - WEEK_MS;
  let completedCount = 0;
  let totalGramsSaved = 0;
  let weekGramsSaved = 0;

  for (const run of runs) {
    if (run.status !== 'completed') continue;
    completedCount += 1;
    const grams = Math.max(0, Math.round(run.estimatedGramsSaved || 0));
    totalGramsSaved += grams;
    const doneAt = run.completedAt ? Date.parse(run.completedAt) : Date.parse(run.startTime);
    if (Number.isFinite(doneAt) && doneAt >= weekCutoff) {
      weekGramsSaved += grams;
    }
  }

  return { completedCount, totalGramsSaved, weekGramsSaved };
}

export function formatCo2Grams(grams: number): string {
  const rounded = Math.max(0, Math.round(grams));
  if (rounded >= 1000) {
    return `${(rounded / 1000).toFixed(1)} kg CO₂`;
  }
  return `${rounded} g CO₂`;
}
