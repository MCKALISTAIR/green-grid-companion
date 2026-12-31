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

/** The lowest-carbon run of `halfHours` back-to-back slots; the earliest one wins a tie. With `endByMs`, only runs that finish by then. */
export function bestWindow(slots: readonly Slot[], halfHours: number, endByMs?: number): Window | null {
  const count = Math.max(1, Math.round(halfHours));
  let best: Window | null = null;
  for (let i = 0; i + count <= slots.length; i++) {
    const average = averageOf(slots, i, count);
    const first = slots[i];
    const last = slots[i + count - 1];
    if (average === null || !first || !last) continue;
    if (endByMs !== undefined && Date.parse(last.to) > endByMs) continue;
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

/** The day as it reads mid-sentence: "today", "tomorrow", or the weekday with its capital ("Friday"). */
export function dayInSentence(iso: string, nowMs: number): string {
  const word = dayWord(iso, nowMs);
  return word === "Today" || word === "Tomorrow" ? word.toLowerCase() : word;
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

/** A run length the person set themselves, in half hours: 30 minutes to 12 hours. */
export const CUSTOM_ID = "custom";
export const CUSTOM_MIN = 1;
export const CUSTOM_MAX = 24;

export interface PlanChoice {
  id: string;
  name: string;
  halfHours: number;
}

/** What the plan is for: a preset appliance, or the person's own run length. */
export function planChoice(appliance: string, customHalfHours: number): PlanChoice {
  if (appliance === CUSTOM_ID) {
    const halfHours = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(customHalfHours) || CUSTOM_MIN));
    return { id: CUSTOM_ID, name: "Custom run", halfHours };
  }
  return APPLIANCES.find((a) => a.id === appliance) ?? APPLIANCES[0];
}

/** "the dishwasher", or "a 2½ hour run" for a custom length. */
export function choicePhrase(choice: PlanChoice): string {
  if (choice.id !== CUSTOM_ID) return `the ${choice.name.toLowerCase()}`;
  return `a ${durationLabel(choice.halfHours).replace(/s$/, "")} run`;
}

/** The next time the clock reads `hhmm` ("07:00") that leaves room for a run of `halfHours` started now. */
export function deadlineAfter(nowMs: number, hhmm: string, halfHours: number): number {
  const [hour = 0, minute = 0] = hhmm.split(":").map(Number);
  const d = new Date(nowMs);
  d.setHours(hour, minute, 0, 0);
  while (d.getTime() < nowMs + halfHours * HALF_HOUR) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** The cleanest single hour in the next 24. */
export function cleanestHourAhead(slots: readonly Slot[]): Window | null {
  return bestWindow(slots.slice(0, 48), 2);
}

/** The alert level people can pick, in gCO₂/kWh; the website's alerts use the same 0 to 100 range. */
export const ALERT_BELOW_MIN = 10;
export const ALERT_BELOW_MAX = 100;
export const ALERT_BELOW_STEP = 10;

/** Clean means the low or very low band, or with `below`, under that many grams. */
function cleanTest(below: number | null) {
  return (slot: Slot | undefined) =>
    !!slot && (below === null ? toBand(slot.band) === "low" || toBand(slot.band) === "very low" : slot.intensity < below);
}

/** The warning level people can pick, in gCO₂/kWh: 1.6.0's range and starting point, which the website's 0 to 100 would not hold. */
export const WARN_ABOVE_MIN = 50;
export const WARN_ABOVE_MAX = 400;
export const WARN_ABOVE_STEP = 10;
export const WARN_ABOVE_START = 250;

/** High means the high or very high band, or with `above`, over that many grams. */
function highTest(above: number | null) {
  return (slot: Slot | undefined) =>
    !!slot && (above === null ? toBand(slot.band) === "high" || toBand(slot.band) === "very high" : slot.intensity > above);
}

const QUIET_FROM = 22;
const QUIET_UNTIL = 7;

export interface Spell {
  /** When to tell the person. */
  at: string;
  /** When the spell ends. */
  until: string;
}

/**
 * When to tell the person a spell has begun, from the forecast: at the start of each spell that has not begun, never
 * between 22:00 and 07:00 (a night spell still running at 07:00 is announced then), only when at least an hour of it
 * is left, and at most once a day. A spell is a run of back-to-back slots that pass `isIn`.
 */
function spellStarts(slots: readonly Slot[], nowMs: number, isIn: (slot: Slot | undefined) => boolean): Spell[] {
  const out: Spell[] = [];
  const days = new Set<string>();
  let i = 0;
  while (i < slots.length) {
    const first = slots[i];
    if (!first || !isIn(first)) {
      i++;
      continue;
    }
    let j = i;
    while (isIn(slots[j + 1]) && Date.parse(slots[j + 1]?.from ?? "") === Date.parse(slots[j]?.to ?? "")) j++;
    const end = Date.parse(slots[j]?.to ?? "");
    const d = new Date(first.from);
    if (d.getHours() >= QUIET_FROM) {
      d.setDate(d.getDate() + 1);
      d.setHours(QUIET_UNTIL, 0, 0, 0);
    } else if (d.getHours() < QUIET_UNTIL) {
      d.setHours(QUIET_UNTIL, 0, 0, 0);
    }
    const at = d.getTime();
    const day = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (at > nowMs && end - at >= 2 * HALF_HOUR && !days.has(day)) {
      days.add(day);
      out.push({ at: new Date(at).toISOString(), until: new Date(end).toISOString() });
    }
    i = j + 1;
  }
  return out.slice(0, 3);
}

/** When to say "the power is clean now": the start of each low-carbon spell, or with `below`, each run under that many grams. */
export function cleanAlerts(slots: readonly Slot[], nowMs: number, below: number | null = null): Spell[] {
  return spellStarts(slots, nowMs, cleanTest(below));
}

/** When to warn "the power is high carbon now": the start of each high-carbon spell, or with `above`, each run over that many grams. */
export function highWarnings(slots: readonly Slot[], nowMs: number, above: number | null = null): Spell[] {
  return spellStarts(slots, nowMs, highTest(above));
}

export interface Outlook {
  /** When to send it. */
  at: string;
  /** The cleanest hour from then until midnight. */
  start: string;
  end: string;
  band: Band;
}

/**
 * The daily outlook at `hhmm` ("08:00") for each coming day whose rest, from that time to midnight, the forecast covers
 * without a gap. A day the forecast doesn't reach gets nothing, rather than an outlook that guesses.
 */
export function dailyOutlooks(slots: readonly Slot[], nowMs: number, hhmm: string): Outlook[] {
  const [hour = 0, minute = 0] = hhmm.split(":").map(Number);
  const out: Outlook[] = [];
  for (let day = 0; day < 3; day++) {
    const at = new Date(nowMs);
    at.setDate(at.getDate() + day);
    at.setHours(hour, minute, 0, 0);
    if (at.getTime() <= nowMs) continue;
    const midnight = new Date(at);
    midnight.setHours(24, 0, 0, 0);
    // The rest of the day: the slot running at `at`, through the one that ends at midnight.
    const first = slots.findIndex((s) => Date.parse(s.to) > at.getTime());
    const last = slots.findIndex((s) => Date.parse(s.to) === midnight.getTime());
    const firstSlot = slots[first];
    if (first < 0 || last < first || !firstSlot || Date.parse(firstSlot.from) > at.getTime()) break;
    if (!isContinuous(slots, first, last - first + 1)) break;
    const rest = slots.slice(first, last + 1);
    const best = bestWindow(rest, Math.min(2, rest.length));
    const bestSlot = best ? rest[best.startIndex] : undefined;
    if (!best || !bestSlot) break;
    out.push({ at: at.toISOString(), start: best.start, end: best.end, band: toBand(bestSlot.band) });
  }
  return out;
}

/** What the share sheet sends for the reading on screen. */
export function shareReadingText(regionName: string, intensity: number, band: Band, ahead: Window | null, nowMs: number): string {
  const lines = [`${regionName}'s electricity is at ${Math.round(intensity)} gCO₂/kWh right now (${bandLabel(band).toLowerCase()}).`];
  if (ahead && ahead.startIndex > 0) {
    lines.push(`Cleanest hour ahead: ${dayInSentence(ahead.start, nowMs)} ${clock(ahead.start)} to ${clock(ahead.end)}.`);
  }
  return `${lines.join(" ")}\n\nFrom GridSense`;
}

/** What the share sheet sends for a planned run. */
export function sharePlanText(choice: PlanChoice, regionName: string, window: Window, nowMs: number): string {
  const when = window.startIndex === 0 ? `now until ${clock(window.end)}` : `${dayInSentence(window.start, nowMs)} ${clock(window.start)} to ${clock(window.end)}`;
  return `Cleanest time to run ${choicePhrase(choice)} in ${regionName}: ${when}, averaging ${Math.round(window.average)} gCO₂/kWh.\n\nFrom GridSense`;
}


/** "1st", "2nd", "3rd", "11th". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Cleanest 2 hours for the dishwasher", "Cleanest 2½ hours" for a custom run. */
export function cleanestLabel(choice: PlanChoice): string {
  const length = `Cleanest ${durationLabel(choice.halfHours)}`;
  return choice.id === CUSTOM_ID ? length : `${length} for the ${choice.name.toLowerCase()}`;
}

const HOUR = 60 * 60 * 1000;

/**
 * When the forecast in hand runs out: the end of its last slot, or null when there are no slots.
 * NESO's regional forecast can stop well short of 24 or 48 hours, so copy that names a window uses this.
 */
export function forecastEnd(slots: readonly Slot[]): string | null {
  let end: string | null = null;
  for (const s of slots) {
    if (end === null || Date.parse(s.to) > Date.parse(end)) end = s.to;
  }
  return end;
}

/** True when the slots run on for at least `hours` from the first slot's start, so a "next N hours" claim holds. */
export function forecastCoversHours(slots: readonly Slot[], hours: number): boolean {
  const end = forecastEnd(slots);
  if (end === null) return false;
  let start = Infinity;
  for (const s of slots) start = Math.min(start, Date.parse(s.from));
  return Date.parse(end) - start >= hours * HOUR;
}

/** The forecast's end as it reads after "until": "23:30", "tomorrow 01:00" or "Friday 01:00". */
export function forecastEndLabel(slots: readonly Slot[], nowMs: number): string | null {
  const end = forecastEnd(slots);
  if (end === null) return null;
  const day = dayInSentence(end, nowMs);
  return day === "today" ? clock(end) : `${day} ${clock(end)}`;
}

/** Plan, when starting now is best: names the two days only when the forecast really covers them. */
export function nothingCleanerCopy(slots: readonly Slot[], nowMs: number): string {
  const label = forecastEndLabel(slots, nowMs);
  if (label === null || forecastCoversHours(slots, 48)) return "Nothing cleaner is forecast in the next two days.";
  return `Nothing cleaner is forecast until ${label}.`;
}

/** Now, when this hour is the cleanest: names the next 24 hours only when the forecast really covers them. */
export function cleanestNowCopy(daySlots: readonly Slot[], nowMs: number): string {
  const label = forecastEndLabel(daySlots, nowMs);
  if (label === null || forecastCoversHours(daySlots, 24)) return "This is the cleanest hour of the next 24.";
  return `This is the cleanest hour until ${label}.`;
}

/** Heading over the forecast tape: "Next 24 hours", or "Forecast until 23:30" when the forecast stops sooner. */
export function forecastHeading(daySlots: readonly Slot[], nowMs: number): string {
  const label = forecastEndLabel(daySlots, nowMs);
  if (label === null || forecastCoversHours(daySlots, 24)) return "Next 24 hours";
  return `Forecast until ${label}`;
}

/** Spoken label for the forecast tape, matching `forecastHeading`. */
export function forecastTapeLabel(daySlots: readonly Slot[], nowMs: number, subject?: string): string {
  const heading = forecastHeading(daySlots, nowMs);
  if (heading === "Next 24 hours") return subject ? `Forecast for ${subject} over the next 24 hours.` : "Forecast for the next 24 hours.";
  return subject ? `Forecast for ${subject} until ${forecastEndLabel(daySlots, nowMs)}.` : `${heading}.`;
}
