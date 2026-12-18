// Pure grid helpers: bands, times and the cleanest-window search. No react-native imports, so `bun test` runs them.

export type Band = "very low" | "low" | "moderate" | "high" | "very high";

export interface Slot {
  from: string;
  to: string;
  intensity: number;
  band: string;
}

const BANDS: readonly Band[] = ["very low", "low", "moderate", "high", "very high"];

/** A band the app knows; a newer backend's unknown value reads as moderate. */
export function toBand(value: string): Band {
  return BANDS.find((b) => b === value) ?? "moderate";
}

export function bandLabel(band: Band): string {
  return { "very low": "Very low carbon", low: "Low carbon", moderate: "Moderate carbon", high: "High carbon", "very high": "Very high carbon" }[band];
}

export function bandAdvice(band: Band): string {
  if (band === "very low" || band === "low") return "A good time to run the washing or charge the car.";
  if (band === "moderate") return "Fine for everyday use. Heavy loads can wait for a cleaner spell.";
  return "Hold off on heavy loads if you can.";
}

const HALF_HOUR = 30 * 60 * 1000;

/** Slots that have not finished yet, oldest first. */
export function upcoming(slots: readonly Slot[], nowMs: number): Slot[] {
  return slots.filter((s) => Date.parse(s.to) > nowMs).sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

/** True when `count` slots from `start` run back to back as half hours, so a gap cannot stretch a window. */
export function isContinuous(slots: readonly Slot[], start: number, count: number): boolean {
  if (start < 0 || count < 1 || start + count > slots.length) return false;
  for (let i = start; i < start + count; i++) {
    const slot = slots[i];
    if (!slot || Date.parse(slot.to) - Date.parse(slot.from) !== HALF_HOUR) return false;
    const next = slots[i + 1];
    if (i + 1 < start + count && (!next || Date.parse(next.from) !== Date.parse(slot.to))) return false;
  }
  return true;
}

export function averageOf(slots: readonly Slot[], start: number, count: number): number | null {
  if (!isContinuous(slots, start, count)) return null;
  let total = 0;
  for (let i = start; i < start + count; i++) total += slots[i]?.intensity ?? 0;
  return total / count;
}

export interface Window {
  startIndex: number;
  halfHours: number;
  start: string;
  end: string;
  average: number;
}

/** The lowest-carbon run of `halfHours` back-to-back slots; the earliest one wins a tie. */
export function bestWindow(slots: readonly Slot[], halfHours: number): Window | null {
  const count = Math.max(1, Math.round(halfHours));
  let best: Window | null = null;
  for (let i = 0; i + count <= slots.length; i++) {
    const average = averageOf(slots, i, count);
    const first = slots[i];
    const last = slots[i + count - 1];
    if (average === null || !first || !last) continue;
    if (!best || average < best.average) best = { startIndex: i, halfHours: count, start: first.from, end: last.to, average };
  }
  return best;
}

/** How much cleaner the window is than starting now, as a whole percent. Never negative. */
export function savingPercent(nowAverage: number | null, windowAverage: number): number {
  if (nowAverage === null || nowAverage <= 0) return 0;
  return Math.max(0, Math.round(((nowAverage - windowAverage) / nowAverage) * 100));
}

const two = (n: number) => String(n).padStart(2, "0");

/** 24-hour clock in the phone's time zone: "02:30". */
export function clock(iso: string): string {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Today", "Tomorrow" or the weekday, by calendar day in the phone's time zone. */
export function dayWord(iso: string, nowMs: number): string {
  const d = new Date(iso);
  const today = new Date(nowMs);
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(d) - midnight(today)) / (24 * 60 * 60 * 1000));
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return WEEKDAYS[d.getDay()] ?? "";
}

export function durationLabel(halfHours: number): string {
  const hours = Math.floor(halfHours / 2);
  const half = halfHours % 2 === 1;
  if (hours === 0) return "30 minutes";
  if (half) return `${hours}½ hours`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

export type FuelKind = "clean" | "fossil" | "other";

export function fuelKind(fuel: string): FuelKind {
  if (["wind", "solar", "hydro", "nuclear"].includes(fuel)) return "clean";
  if (["gas", "coal"].includes(fuel)) return "fossil";
  return "other";
}

export function fuelLabel(fuel: string): string {
  return fuel.charAt(0).toUpperCase() + fuel.slice(1);
}

export const APPLIANCES = [
  { id: "washing", name: "Washing machine", halfHours: 3 },
  { id: "dishwasher", name: "Dishwasher", halfHours: 4 },
  { id: "dryer", name: "Tumble dryer", halfHours: 2 },
  { id: "topup", name: "Car top-up", halfHours: 8 },
  { id: "charge", name: "Full car charge", halfHours: 14 },
] as const;

export type ApplianceId = (typeof APPLIANCES)[number]["id"];
