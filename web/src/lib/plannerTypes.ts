/* Pure planner types and small helpers (no network, no React). */

export type PlannerBand = "high" | "steady" | "careful";
export type GoalCategory =
  | "career"
  | "money"
  | "relationship"
  | "health"
  | "study"
  | "family"
  | "other";

export interface PlannerBsDate {
  year: number;
  month: number;
  month_name_en: string;
  month_name_ne: string;
  day: number;
  formatted: string;
  formatted_ne: string;
}

export interface PlannerWeekday {
  index: number;
  en: string;
  ne: string;
  lord: string;
  lord_ne: string;
}

export interface PlannerFactor {
  key: string;
  title_en: string;
  title_ne: string;
  points: number;
  max_points: number;
  polarity: "positive" | "neutral" | "negative";
  detail_en: string;
  detail_ne: string;
}

export interface PlannerTransit {
  planet: string;
  planet_ne: string;
  sign: string;
  sign_ne: string;
  house_from_moon: number;
  house_from_lagna: number;
  favorable: boolean;
  text_en: string;
  text_ne: string;
}

export interface PlannerWindow {
  id: string;
  label_en: string;
  label_ne: string;
  start: string;
  end: string;
  basis_en: string;
  basis_ne: string;
}

export interface PlannerPanchanga {
  tithi_en: string;
  tithi_ne: string;
  paksha: string;
  tithi_lord: string;
  tithi_lord_ne: string;
  nakshatra_en: string;
  nakshatra_ne: string;
  pada: number;
  nakshatra_lord: string;
  nakshatra_lord_ne: string;
  yoga_en: string;
  yoga_ne: string;
  karana_en: string;
  karana_ne: string;
  vara_en: string;
  vara_ne: string;
  vara_lord: string;
  vara_lord_ne: string;
  sunrise: string | null;
  sunset: string | null;
}

export interface PlannerDasha {
  mahadasha: string;
  mahadasha_ne: string;
  antardasha: string;
  antardasha_ne: string;
  md_start: string;
  md_end: string;
  ad_start: string;
  ad_end: string;
}

export interface PlannerMoon {
  sign: string;
  sign_ne: string;
  nakshatra_en: string;
  nakshatra_ne: string;
  pada: number;
  house: number;
  house_from_moon: number;
}

export interface PlannerDay {
  date: string;
  bs_date: PlannerBsDate;
  weekday: PlannerWeekday;
  score: number;
  band: PlannerBand;
  factors: PlannerFactor[];
  focus: { en: string; ne: string };
  transits: PlannerTransit[];
  best_windows: PlannerWindow[];
  avoid_windows: PlannerWindow[];
  panchanga: PlannerPanchanga;
  dasha: PlannerDasha;
  moon: PlannerMoon;
  notes: string[];
  notes_ne: string[];
}

export interface PlannerMonthDay {
  date: string;
  day: number;
  weekday_index: number;
  weekday_en: string;
  weekday_ne: string;
  score: number;
  band: PlannerBand;
  tithi_en: string;
  tithi_ne: string;
  nakshatra_en: string;
  nakshatra_ne: string;
  pada: number;
  moon_sign: string;
  moon_sign_ne: string;
  house_from_moon: number;
  bs_day: number;
  bs_month_name_en: string;
  bs_month_name_ne: string;
  bs_formatted: string;
  bs_formatted_ne: string;
}

export interface PlannerMonthEvent {
  date: string;
  kind: "dasha" | "ingress";
  title_en: string;
  title_ne: string;
  level: "mahadasha" | "antardasha" | null;
  lord: string | null;
  lord_ne: string | null;
  sign_from: string | null;
  sign_from_ne: string | null;
  sign_to: string | null;
  sign_to_ne: string | null;
}

export interface PlannerMonth {
  year: number;
  month: number;
  days_in_month: number;
  days: PlannerMonthDay[];
  events: PlannerMonthEvent[];
}

export type RhythmKind = "best" | "avoid" | "open";

export interface RhythmCell {
  hour: number;
  kind: RhythmKind;
}

/**
 * 24 hour cells (00:00 to 23:00) classified from the computed best and avoid
 * windows. A cell is "best" when any part of its hour overlaps a best window,
 * "avoid" when it only overlaps an avoid window, and "open" otherwise. This
 * draws the real windows; it invents no extra score.
 */
export function rhythmCellsForDay(best: PlannerWindow[], avoid: PlannerWindow[]): RhythmCell[] {
  const ranges = (windows: PlannerWindow[]): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const w of windows) {
      const s = hhmmToMinutes(w.start);
      const e = hhmmToMinutes(w.end);
      if (s !== null && e !== null && e > s) out.push([s, e]);
    }
    return out;
  };
  const bestRanges = ranges(best);
  const avoidRanges = ranges(avoid);
  const overlaps = (list: Array<[number, number]>, from: number, to: number): boolean =>
    list.some(([s, e]) => s < to && e > from);
  const cells: RhythmCell[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    const from = hour * 60;
    const to = from + 60;
    const kind: RhythmKind = overlaps(bestRanges, from, to)
      ? "best"
      : overlaps(avoidRanges, from, to)
        ? "avoid"
        : "open";
    cells.push({ hour, kind });
  }
  return cells;
}

export interface GoalReason {
  key: string;
  text_en: string;
  text_ne: string;
}

export interface GoalPeriod {
  start: string;
  end: string;
  days: number;
  strength: number;
  label_en: string;
  label_ne: string;
  reasons: GoalReason[];
}

export interface GoalPeriods {
  category: GoalCategory;
  houses: number[];
  house_lords: string[];
  house_lords_ne: string[];
  start_date: string;
  end_date: string;
  days: number;
  periods: GoalPeriod[];
}

export interface PlannerGoal {
  id: string;
  title: string;
  category: GoalCategory;
  targetDate?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CheckinEntry {
  date: string;
  mood: number;
  energy: number;
  note?: string;
  updatedAt: string;
}

export type StorageScope = "account" | "device";

export interface StorageOwner {
  scope: StorageScope;
  suffix: string;
}

export const GOAL_CATEGORY_LIST: GoalCategory[] = [
  "career",
  "money",
  "relationship",
  "health",
  "study",
  "family",
  "other",
];

export function isGoalCategory(value: unknown): value is GoalCategory {
  return typeof value === "string" && (GOAL_CATEGORY_LIST as string[]).includes(value);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function localTodayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function bandForScore(score: number): PlannerBand {
  if (score >= 70) return "high";
  if (score >= 45) return "steady";
  return "careful";
}

export function bandRange(band: PlannerBand): string {
  if (band === "high") return "70-100";
  if (band === "steady") return "45-69";
  return "0-44";
}

/** "HH:MM" -> minutes since midnight (or null when the value is malformed). */
export function hhmmToMinutes(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NE_MONTHS = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"];
const EN_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const NE_WEEKDAYS = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
const NE_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

/** Convert ASCII digits to Devanagari digits. */
export function toNepaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => NE_DIGITS[parseInt(d, 10)]);
}

export function formatLongDate(iso: string, lang: "en" | "ne"): string {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return iso;
  // Format manually so Nepali dates never depend on the browser's ICU data.
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (lang === "ne") {
    return `${NE_WEEKDAYS[wd]}, ${toNepaliDigits(d)} ${NE_MONTHS[m - 1]} ${toNepaliDigits(y)}`;
  }
  return `${EN_WEEKDAYS[wd]}, ${d} ${EN_MONTHS[m - 1]} ${y}`;
}

export function formatShortDate(iso: string, lang: "en" | "ne"): string {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return iso;
  if (lang === "ne") return `${toNepaliDigits(d)} ${NE_MONTHS[m - 1]} ${toNepaliDigits(y)}`;
  const short = EN_MONTHS[m - 1].slice(0, 3);
  return `${d} ${short} ${y}`;
}

export function formatMonthTitle(year: number, month: number, lang: "en" | "ne"): string {
  if (!year || !month || month < 1 || month > 12) return `${year}-${String(month).padStart(2, "0")}`;
  if (lang === "ne") return `${NE_MONTHS[month - 1]} ${toNepaliDigits(year)}`;
  return `${EN_MONTHS[month - 1]} ${year}`;
}

/** Leading blank cells before day 1 when the week starts on Sunday. */
export function monthStartOffset(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Move {year, month} by a signed number of months. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const zero = year * 12 + (month - 1) + delta;
  return { year: Math.floor(zero / 12), month: (zero % 12) + 1 };
}

/** The last N calendar days ending today, oldest first. */
export function lastNDates(days: number, todayIso: string): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) out.push(addDaysIso(todayIso, -i));
  return out;
}

/** Months to load so that [startIso, endIso] is fully covered. */
export function monthsCovering(startIso: string, endIso: string): Array<{ year: number; month: number }> {
  const [sy, sm] = startIso.split("-").map((n) => parseInt(n, 10));
  const [ey, em] = endIso.split("-").map((n) => parseInt(n, 10));
  const out: Array<{ year: number; month: number }> = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    out.push({ year: y, month: m });
    if (m === 12) {
      m = 1;
      y += 1;
    } else {
      m += 1;
    }
  }
  return out;
}
