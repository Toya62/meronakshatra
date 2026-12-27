import type {
  CheckinEntry,
  GoalCategory,
  GoalPeriods,
  PlannerDay,
  PlannerGoal,
  StorageOwner,
} from "./plannerTypes.ts";
import { isGoalCategory } from "./plannerTypes.ts";

export * from "./plannerTypes.ts";

/**
 * Signed-in readers get their own bucket keyed by user id, so two accounts on
 * the same browser never share goals or check-ins. Guests use the device
 * bucket. Both live in localStorage and the UI states this plainly.
 */
export function storageOwner(userId?: string | null): StorageOwner {
  const id = (userId ?? "").trim();
  if (id) return { scope: "account", suffix: `user_${encodeURIComponent(id)}` };
  return { scope: "device", suffix: "device" };
}

export const GOALS_PREFIX = "nakshatra_planner_goals_";
export const CHECKINS_PREFIX = "nakshatra_planner_checkins_";

export function goalsStorageKey(owner: StorageOwner): string {
  return `${GOALS_PREFIX}${owner.suffix}`;
}

export function checkinsStorageKey(owner: StorageOwner): string {
  return `${CHECKINS_PREFIX}${owner.suffix}`;
}

function readJsonArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, value: T[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function sanitizeGoal(raw: unknown): PlannerGoal | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === "string" ? rec.id : "";
  const title = typeof rec.title === "string" ? rec.title.trim() : "";
  if (!id || !title) return null;
  const category = isGoalCategory(rec.category) ? rec.category : "other";
  const goal: PlannerGoal = {
    id,
    title: title.slice(0, 120),
    category,
    createdAt: typeof rec.createdAt === "string" ? rec.createdAt : new Date().toISOString(),
    updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : new Date().toISOString(),
  };
  if (typeof rec.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rec.targetDate)) {
    goal.targetDate = rec.targetDate;
  }
  if (typeof rec.note === "string" && rec.note.trim()) goal.note = rec.note.trim().slice(0, 500);
  return goal;
}

export function loadGoals(owner: StorageOwner): PlannerGoal[] {
  return readJsonArray<unknown>(goalsStorageKey(owner))
    .map(sanitizeGoal)
    .filter((g): g is PlannerGoal => g !== null);
}

export function saveGoals(owner: StorageOwner, goals: PlannerGoal[]): boolean {
  return writeJsonArray(goalsStorageKey(owner), goals);
}

export function newGoalId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `goal_${Date.now().toString(36)}_${rand}`;
}

export function createGoal(
  input: { title: string; category: GoalCategory; targetDate?: string; note?: string },
  now: Date = new Date(),
): PlannerGoal {
  const stamp = now.toISOString();
  const goal: PlannerGoal = {
    id: newGoalId(),
    title: input.title.trim().slice(0, 120),
    category: input.category,
    createdAt: stamp,
    updatedAt: stamp,
  };
  if (input.targetDate) goal.targetDate = input.targetDate;
  if (input.note && input.note.trim()) goal.note = input.note.trim().slice(0, 500);
  return goal;
}

export function updateGoal(
  goals: PlannerGoal[],
  id: string,
  patch: { title: string; category: GoalCategory; targetDate?: string; note?: string },
  now: Date = new Date(),
): PlannerGoal[] {
  return goals.map((g) => {
    if (g.id !== id) return g;
    const next: PlannerGoal = {
      ...g,
      title: patch.title.trim().slice(0, 120),
      category: patch.category,
      updatedAt: now.toISOString(),
    };
    if (patch.targetDate) next.targetDate = patch.targetDate;
    else delete next.targetDate;
    if (patch.note && patch.note.trim()) next.note = patch.note.trim().slice(0, 500);
    else delete next.note;
    return next;
  });
}

export function deleteGoal(goals: PlannerGoal[], id: string): PlannerGoal[] {
  return goals.filter((g) => g.id !== id);
}

export function isValidRating(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

export function upsertCheckin(entries: CheckinEntry[], entry: CheckinEntry): CheckinEntry[] {
  const rest = entries.filter((e) => e.date !== entry.date);
  return [...rest, entry].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function loadCheckins(owner: StorageOwner): CheckinEntry[] {
  return readJsonArray<unknown>(checkinsStorageKey(owner))
    .map((raw) => {
      if (!raw || typeof raw !== "object") return null;
      const rec = raw as Record<string, unknown>;
      if (typeof rec.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) return null;
      const mood = Number(rec.mood);
      const energy = Number(rec.energy);
      if (!isValidRating(mood) || !isValidRating(energy)) return null;
      const entry: CheckinEntry = {
        date: rec.date,
        mood,
        energy,
        updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : new Date().toISOString(),
      };
      if (typeof rec.note === "string" && rec.note.trim()) entry.note = rec.note.trim().slice(0, 500);
      return entry;
    })
    .filter((e): e is CheckinEntry => e !== null)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function saveCheckins(owner: StorageOwner, entries: CheckinEntry[]): boolean {
  return writeJsonArray(checkinsStorageKey(owner), entries);
}

/** How many of the last 30 days have a check-in, for the history header. */
export function countCheckinsInWindow(entries: CheckinEntry[], dates: string[]): number {
  const set = new Set(dates);
  return entries.filter((e) => set.has(e.date)).length;
}

/* ------------------------------------------------------------------ */
/* AI context builders (deterministic, computed data only)             */
/* ------------------------------------------------------------------ */

/** Compact context sent to the consultation as planner_context. */
export function buildDayAiContext(day: PlannerDay, lang: "en" | "ne"): string {
  const isNe = lang === "ne";
  const lines: string[] = [];
  lines.push(`Computed daily planner for ${day.date} (${day.bs_date.formatted} BS).`);
  lines.push(`Day score ${day.score}/100, band ${day.band}.`);
  lines.push(
    `Tithi ${day.panchanga.tithi_en}, nakshatra ${day.panchanga.nakshatra_en} pada ${day.panchanga.pada}, Moon in ${day.moon.sign}.`,
  );
  lines.push(
    `Mahadasha ${day.dasha.mahadasha} (${day.dasha.md_start.slice(0, 10)} to ${day.dasha.md_end.slice(0, 10)}), Antardasha ${day.dasha.antardasha} (${day.dasha.ad_start.slice(0, 10)} to ${day.dasha.ad_end.slice(0, 10)}).`,
  );
  lines.push("Score factors:");
  for (const f of day.factors) {
    const detail = isNe ? f.detail_ne : f.detail_en;
    lines.push(`- ${f.key}: ${f.points}/${f.max_points} points. ${detail}`);
  }
  lines.push(`Focus line: ${isNe ? day.focus.ne : day.focus.en}`);
  if (day.best_windows.length > 0) {
    lines.push(
      "Best windows: " +
        day.best_windows
          .map((w) => `${isNe ? w.label_ne : w.label_en} ${w.start}-${w.end}`)
          .join("; "),
    );
  }
  if (day.avoid_windows.length > 0) {
    lines.push(
      "Avoid windows: " +
        day.avoid_windows
          .map((w) => `${isNe ? w.label_ne : w.label_en} ${w.start}-${w.end}`)
          .join("; "),
    );
  }
  if (day.transits.length > 0) {
    lines.push("Top transits:");
    for (const t of day.transits) {
      lines.push(
        `- ${t.planet} in ${t.sign}, house ${t.house_from_moon} from Moon: ${isNe ? t.text_ne : t.text_en}`,
      );
    }
  }
  if (day.notes.length > 0) lines.push(`Notes: ${day.notes.join(" ")}`);
  return lines.join("\n").slice(0, 3800);
}

export function buildGoalAiContext(
  goal: PlannerGoal,
  periods: GoalPeriods | null,
  lang: "en" | "ne",
): string {
  const isNe = lang === "ne";
  const lines: string[] = [];
  lines.push(`Goal: ${goal.title}`);
  lines.push(`Category: ${goal.category}.`);
  if (goal.targetDate) lines.push(`Target date: ${goal.targetDate}.`);
  if (goal.note) lines.push(`Reader note: ${goal.note}`);
  if (periods) {
    lines.push(
      `Mapped houses: ${periods.houses.join(", ")}. House lords: ${periods.house_lords.join(", ")}.`,
    );
    lines.push(
      `Computed 90-day scan from ${periods.start_date} to ${periods.end_date} (supportive threshold 40/100).`,
    );
    if (periods.periods.length === 0) {
      lines.push("No supportive periods reached 40/100 in this window.");
    } else {
      lines.push("Supportive periods:");
      for (const p of periods.periods.slice(0, 8)) {
        lines.push(
          `- ${p.start} to ${p.end} (${p.days} days), strength ${p.strength}/100: ${isNe ? p.label_ne : p.label_en}. Basis: ${p.reasons
            .map((r) => (isNe ? r.text_ne : r.text_en))
            .join(" ")}`,
        );
      }
    }
  } else {
    lines.push("Supportive periods are not loaded yet.");
  }
  return lines.join("\n").slice(0, 3800);
}

export function buildCalendarDayAiContext(day: PlannerDay, lang: "en" | "ne"): string {
  return `Selected calendar day.\n${buildDayAiContext(day, lang)}`;
}
