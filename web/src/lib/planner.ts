import { fetchJsonWithTimeout } from "./api/client";
import { getApiBaseUrl, buildApiHeaders } from "./api";
import { BirthDataInput, getBirthKey } from "./types";
import type {
  GoalCategory,
  GoalPeriods,
  PlannerDay,
  PlannerMonth,
} from "./plannerTypes";

export * from "./plannerTypes";
export * from "./plannerStore";

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: { compute_ms?: number; [key: string]: unknown };
}

function birthBody(birth: BirthDataInput): Record<string, unknown> {
  return {
    year: birth.year,
    month: birth.month,
    day: birth.day,
    hour: birth.hour,
    minute: birth.minute,
    second: birth.second ?? 0,
    latitude: birth.latitude,
    longitude: birth.longitude,
    timezone: birth.timezone,
    place_name: birth.place_name ?? null,
    ayanamsa: birth.ayanamsa || "jhora_lahiri",
    house_system: birth.house_system || "WholeSign",
  };
}

const dayCache = new Map<string, PlannerDay>();
const DAY_CACHE_LIMIT = 64;

function dayCacheKey(birth: BirthDataInput, date: string | null): string {
  return `${getBirthKey(birth)}|${date ?? "today"}`;
}

const monthCache = new Map<string, PlannerMonth>();
const MONTH_STORAGE_PREFIX = "nakshatra_planner_month_";

function monthKey(birth: BirthDataInput, year: number, month: number): string {
  return `${getBirthKey(birth)}|${year}-${String(month).padStart(2, "0")}`;
}

export function clearPlannerCaches(): void {
  dayCache.clear();
  monthCache.clear();
}

export async function fetchPlannerDay(
  birth: BirthDataInput,
  date?: string | null,
  options: { force?: boolean } = {},
): Promise<{ day: PlannerDay; computeMs?: number }> {
  const key = dayCacheKey(birth, date ?? null);
  if (!options.force && dayCache.has(key)) {
    return { day: dayCache.get(key) as PlannerDay };
  }
  const res = await fetchJsonWithTimeout<Envelope<PlannerDay>>(
    `${getApiBaseUrl()}/planner/day`,
    {
      method: "POST",
      headers: buildApiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...birthBody(birth), date: date ?? null }),
      timeoutMs: 30000,
      label: "Planner day",
    },
  );
  dayCache.set(key, res.data);
  if (dayCache.size > DAY_CACHE_LIMIT) {
    const first = dayCache.keys().next().value;
    if (first) dayCache.delete(first);
  }
  return { day: res.data, computeMs: res.meta?.compute_ms };
}

function readStoredMonth(key: string): PlannerMonth | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${MONTH_STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlannerMonth;
    if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) return parsed;
  } catch {}
  return null;
}

function storeMonth(key: string, data: PlannerMonth): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${MONTH_STORAGE_PREFIX}${key}`, JSON.stringify(data));
  } catch {}
}

export function getCachedPlannerMonth(
  birth: BirthDataInput,
  year: number,
  month: number,
): PlannerMonth | null {
  const key = monthKey(birth, year, month);
  if (monthCache.has(key)) return monthCache.get(key) as PlannerMonth;
  const stored = readStoredMonth(key);
  if (stored) {
    monthCache.set(key, stored);
    return stored;
  }
  return null;
}

/**
 * One backend call per chart and month. The result is kept in memory and in
 * sessionStorage so moving between Calendar and Check-in does not refetch.
 */
export async function fetchPlannerMonth(
  birth: BirthDataInput,
  year: number,
  month: number,
  options: { force?: boolean } = {},
): Promise<{ month: PlannerMonth; computeMs?: number; cached: boolean }> {
  const key = monthKey(birth, year, month);
  if (!options.force) {
    const hit = getCachedPlannerMonth(birth, year, month);
    if (hit) return { month: hit, computeMs: undefined, cached: true };
  }
  const res = await fetchJsonWithTimeout<Envelope<PlannerMonth>>(
    `${getApiBaseUrl()}/planner/month`,
    {
      method: "POST",
      headers: buildApiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...birthBody(birth), target_year: year, target_month: month }),
      timeoutMs: 45000,
      label: "Planner month",
    },
  );
  monthCache.set(key, res.data);
  storeMonth(key, res.data);
  return { month: res.data, computeMs: res.meta?.compute_ms, cached: false };
}

const goalCache = new Map<string, GoalPeriods>();

export function clearGoalCache(): void {
  goalCache.clear();
}

export async function fetchGoalPeriods(
  birth: BirthDataInput,
  category: GoalCategory,
  startDate?: string | null,
  days: number = 90,
  options: { force?: boolean } = {},
): Promise<{ periods: GoalPeriods; computeMs?: number }> {
  const key = `${getBirthKey(birth)}|${category}|${startDate ?? "today"}|${days}`;
  if (!options.force && goalCache.has(key)) {
    return { periods: goalCache.get(key) as GoalPeriods };
  }
  const res = await fetchJsonWithTimeout<Envelope<GoalPeriods>>(
    `${getApiBaseUrl()}/planner/goal-periods`,
    {
      method: "POST",
      headers: buildApiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        ...birthBody(birth),
        category,
        start_date: startDate ?? null,
        days,
      }),
      timeoutMs: 45000,
      label: "Goal periods",
    },
  );
  goalCache.set(key, res.data);
  return { periods: res.data, computeMs: res.meta?.compute_ms };
}
