import test from "node:test";
import assert from "node:assert/strict";
import {
  CHECKINS_PREFIX,
  GOALS_PREFIX,
  addDaysIso,
  bandForScore,
  buildDayAiContext,
  buildGoalAiContext,
  checkinsStorageKey,
  countCheckinsInWindow,
  createGoal,
  formatLongDate,
  formatMonthTitle,
  formatShortDate,
  deleteGoal,
  goalsStorageKey,
  hhmmToMinutes,
  isGoalCategory,
  lastNDates,
  loadCheckins,
  loadGoals,
  monthsCovering,
  monthStartOffset,
  saveCheckins,
  saveGoals,
  shiftMonth,
  storageOwner,
  updateGoal,
  upsertCheckin,
} from "./plannerStore.ts";
import { rhythmCellsForDay, type CheckinEntry, type PlannerDay, type PlannerGoal, type PlannerWindow } from "./plannerTypes.ts";

// Minimal localStorage/sessionStorage double so the persistence helpers run in Node.
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

const local = new MemoryStorage();
const session = new MemoryStorage();
(globalThis as unknown as { window: unknown }).window = { localStorage: local, sessionStorage: session };

test("storage owner separates guests from signed-in accounts", () => {
  const guest = storageOwner(null);
  assert.deepEqual(guest, { scope: "device", suffix: "device" });
  const a = storageOwner("user-a");
  const b = storageOwner("user-b");
  assert.equal(a.scope, "account");
  assert.notEqual(goalsStorageKey(a), goalsStorageKey(b));
  assert.notEqual(goalsStorageKey(a), goalsStorageKey(guest));
  assert.ok(goalsStorageKey(a).startsWith(GOALS_PREFIX));
  assert.ok(checkinsStorageKey(guest).startsWith(CHECKINS_PREFIX));
  // Signed-out readers never see the account bucket.
  assert.equal(loadGoals(guest).length, 0);
});

test("goal CRUD persists across a reload and survives updates and deletes", () => {
  const owner = storageOwner("user-goals");
  const created = createGoal(
    { title: "Ask for a new role", category: "career", targetDate: "2027-03-01", note: "Prepare a one-page case." },
    new Date("2026-12-27T09:00:00Z"),
  );
  assert.equal(created.category, "career");
  let goals: PlannerGoal[] = [created];
  assert.equal(saveGoals(owner, goals), true);

  // Simulated reload reads from storage.
  let loaded = loadGoals(owner);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].title, "Ask for a new role");
  assert.equal(loaded[0].targetDate, "2027-03-01");
  assert.equal(loaded[0].note, "Prepare a one-page case.");

  goals = updateGoal(loaded, created.id, { title: "Ask for the lead role", category: "career", note: "" }, new Date("2026-12-28T09:00:00Z"));
  assert.equal(saveGoals(owner, goals), true);
  loaded = loadGoals(owner);
  assert.equal(loaded[0].title, "Ask for the lead role");
  assert.equal(loaded[0].targetDate, undefined);
  assert.equal(loaded[0].note, undefined);
  assert.equal(loaded[0].updatedAt, "2026-12-28T09:00:00.000Z");

  const second = createGoal({ title: "Walk daily", category: "health" });
  saveGoals(owner, [...loaded, second]);
  assert.equal(loadGoals(owner).length, 2);

  goals = deleteGoal(loadGoals(owner), created.id);
  assert.equal(saveGoals(owner, goals), true);
  assert.equal(loadGoals(owner).length, 1);
  assert.equal(loadGoals(owner)[0].title, "Walk daily");
});

test("goal and check-in buckets for two accounts stay apart", () => {
  const a = storageOwner("acct-1");
  const b = storageOwner("acct-2");
  saveGoals(a, [createGoal({ title: "Only for A", category: "study" })]);
  saveGoals(b, [createGoal({ title: "Only for B", category: "money" })]);
  assert.equal(loadGoals(a)[0].title, "Only for A");
  assert.equal(loadGoals(b)[0].title, "Only for B");
  assert.equal(loadGoals(storageOwner(null)).length, 0);
  local.clear();
});

test("corrupt or partial storage never crashes and drops bad rows", () => {
  const owner = storageOwner("user-corrupt");
  const key = goalsStorageKey(owner);
  local.setItem(key, "{not json");
  assert.deepEqual(loadGoals(owner), []);
  local.setItem(
    key,
    JSON.stringify([
      { id: "g1", title: "Valid goal", category: "not-a-category" },
      { id: "", title: "No id", category: "career" },
      { id: "g2", title: "   ", category: "career" },
      null,
    ]),
  );
  const goals = loadGoals(owner);
  assert.equal(goals.length, 1);
  assert.equal(goals[0].title, "Valid goal");
  assert.equal(goals[0].category, "other");
  local.clear();
});

test("check-in save then edit today keeps one entry per date and persists", () => {
  const owner = storageOwner("user-checkin");
  const day = "2026-12-27";
  let entries: CheckinEntry[] = [];
  entries = upsertCheckin(entries, { date: day, mood: 4, energy: 3, note: "Good sleep", updatedAt: "2026-12-27T08:00:00Z" });
  assert.equal(saveCheckins(owner, entries), true);

  // Reload, then edit the same day.
  let loaded = loadCheckins(owner);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].mood, 4);
  assert.equal(loaded[0].note, "Good sleep");

  const edited: CheckinEntry = { date: day, mood: 2, energy: 5, updatedAt: "2026-12-27T19:00:00Z" };
  saveCheckins(owner, upsertCheckin(loaded, edited));
  loaded = loadCheckins(owner);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].mood, 2);
  assert.equal(loaded[0].energy, 5);
  assert.equal(loaded[0].note, undefined);
  assert.equal(loaded[0].updatedAt, "2026-12-27T19:00:00Z");

  // A second day sorts newest first and both survive a reload.
  saveCheckins(owner, upsertCheckin(loaded, { date: "2026-12-28", mood: 5, energy: 4, updatedAt: "2026-12-28T08:00:00Z" }));
  loaded = loadCheckins(owner);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].date, "2026-12-28");
  assert.equal(loaded[1].date, day);

  // Out-of-range ratings are rejected on load.
  local.setItem(checkinsStorageKey(owner), JSON.stringify([{ date: "2026-12-27", mood: 9, energy: 3 }]));
  assert.deepEqual(loadCheckins(owner), []);
  local.clear();
});

test("date helpers: 30-day window, month boundaries and calendar offsets", () => {
  const dates = lastNDates(30, "2026-12-27");
  assert.equal(dates.length, 30);
  assert.equal(dates[0], "2026-11-28");
  assert.equal(dates[29], "2026-12-27");

  const months = monthsCovering(dates[0], dates[29]);
  assert.deepEqual(months, [
    { year: 2026, month: 11 },
    { year: 2026, month: 12 },
  ]);
  assert.deepEqual(monthsCovering("2026-12-15", "2027-01-10"), [
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
  ]);

  assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysIso("2027-01-01", -1), "2026-12-31");
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(shiftMonth(2026, 12, -11), { year: 2026, month: 1 });

  // 1 Dec 2026 is a Tuesday, so a Sunday-first grid has two leading blanks.
  assert.equal(monthStartOffset(2026, 12), 2);
  assert.equal(monthStartOffset(2026, 11), 0);

  assert.equal(bandForScore(70), "high");
  assert.equal(bandForScore(69), "steady");
  assert.equal(bandForScore(45), "steady");
  assert.equal(bandForScore(44), "careful");
  assert.equal(hhmmToMinutes("07:05"), 425);
  assert.equal(hhmmToMinutes("24:00"), null);
  assert.equal(hhmmToMinutes("bad"), null);
});

test("category guard accepts only the seven documented categories", () => {
  for (const c of ["career", "money", "relationship", "health", "study", "family", "other"]) {
    assert.equal(isGoalCategory(c), true, c);
  }
  assert.equal(isGoalCategory("travel"), false);
  assert.equal(isGoalCategory(null), false);
});

const SAMPLE_DAY: PlannerDay = {
  date: "2026-12-27",
  bs_date: { year: 2083, month: 9, month_name_en: "Poush", month_name_ne: "पुस", day: 12, formatted: "2083 Poush 12", formatted_ne: "२०८३ पुस १२" },
  weekday: { index: 0, en: "Sunday", ne: "आइतबार", lord: "Sun", lord_ne: "सूर्य" },
  score: 53,
  band: "steady",
  factors: [
    { key: "moon_house", title_en: "Moon house", title_ne: "चन्द्र भाव", points: 25, max_points: 25, polarity: "positive", detail_en: "Moon is 7 houses from natal Moon.", detail_ne: "चन्द्र जन्म चन्द्रबाट ७ भावमा।" },
    { key: "tithi", title_en: "Tithi", title_ne: "तिथि", points: 5, max_points: 20, polarity: "negative", detail_en: "Rikta tithi, avoid new starts.", detail_ne: "रिक्त तिथि।" },
  ],
  focus: { en: "Steady progress: finish what is open.", ne: "स्थिर प्रगति: खुला काम पूरा गर्नुहोस्।" },
  transits: [
    { planet: "Rahu", planet_ne: "राहु", sign: "Capricorn", sign_ne: "मकर", house_from_moon: 1, house_from_lagna: 6, favorable: false, text_en: "Rahu in Capricorn, house 1 from Moon.", text_ne: "राहु मकरमा।" },
  ],
  best_windows: [{ id: "brahma", label_en: "Brahma Muhurtha", label_ne: "ब्रह्म मुहूर्त", start: "05:29", end: "06:17", basis_en: "Pre-dawn.", basis_ne: "बिहान अघि।" }],
  avoid_windows: [{ id: "rahu", label_en: "Rahu Kalam", label_ne: "राहु काल", start: "16:42", end: "18:05", basis_en: "8th part of Sunday daylight.", basis_ne: "आइतबारको आठौं भाग।" }],
  panchanga: {
    tithi_en: "Krishna Chaturdashi", tithi_ne: "कृष्ण चतुर्दशी", paksha: "Krishna", tithi_lord: "Venus", tithi_lord_ne: "शुक्र",
    nakshatra_en: "Uttara Ashadha", nakshatra_ne: "उत्तराषाढा", pada: 2, nakshatra_lord: "Sun", nakshatra_lord_ne: "सूर्य",
    yoga_en: "Dhriti", yoga_ne: "Dhriti", karana_en: "Shakuni", karana_ne: "Shakuni",
    vara_en: "Sunday", vara_ne: "आइतबार", vara_lord: "Sun", vara_lord_ne: "सूर्य", sunrise: "07:05:48", sunset: "18:05:15",
  },
  dasha: { mahadasha: "Rahu", mahadasha_ne: "राहु", antardasha: "Moon", antardasha_ne: "चन्द्र", md_start: "2011-01-04 15:25:36", md_end: "2029-01-04 03:25:36", ad_start: "2025-12-04 09:00:00", ad_end: "2027-06-04 09:00:00" },
  moon: { sign: "Capricorn", sign_ne: "मकर", nakshatra_en: "Uttara Ashadha", nakshatra_ne: "उत्तराषाढा", pada: 2, house: 6, house_from_moon: 7 },
  notes: [],
  notes_ne: [],
};

test("AI day context carries computed score, factors, windows and dasha only", () => {
  const ctx = buildDayAiContext(SAMPLE_DAY, "en");
  assert.match(ctx, /2026-12-27/);
  assert.match(ctx, /Day score 53\/100, band steady/);
  assert.match(ctx, /moon_house: 25\/25 points/);
  assert.match(ctx, /Brahma Muhurtha 05:29-06:17/);
  assert.match(ctx, /Rahu Kalam 16:42-18:05/);
  assert.match(ctx, /Mahadasha Rahu \(2011-01-04 to 2029-01-04\)/);
  assert.match(ctx, /Rahu in Capricorn, house 1 from Moon/);
  assert.ok(ctx.length <= 3800);
  const ne = buildDayAiContext(SAMPLE_DAY, "ne");
  assert.match(ne, /स्थिर प्रगति/);
  assert.match(ne, /रिक्त तिथि/);
});

test("AI goal context lists mapped houses and computed periods with basis", () => {
  const goal = createGoal({ title: "Ask for a new role", category: "career", note: "Keep it short" });
  const ctx = buildGoalAiContext(
    goal,
    {
      category: "career",
      houses: [10],
      house_lords: ["Sun"],
      house_lords_ne: ["सूर्य"],
      start_date: "2026-12-27",
      end_date: "2027-03-26",
      days: 90,
      periods: [
        {
          start: "2027-01-02",
          end: "2027-03-31",
          days: 89,
          strength: 40,
          label_en: "Career house lord in a strong transit",
          label_ne: "कर्म भावेश बलियो गोचरमा",
          reasons: [{ key: "house_lord_transit", text_en: "The Sun, lord of your 10th house, transits a supportive house from your Moon.", text_ne: "सूर्य शुभ गोचरमा।" }],
        },
      ],
    },
    "en",
  );
  assert.match(ctx, /Goal: Ask for a new role/);
  assert.match(ctx, /Mapped houses: 10\. House lords: Sun/);
  assert.match(ctx, /2027-01-02 to 2027-03-31 \(89 days\), strength 40\/100/);
  assert.match(ctx, /lord of your 10th house/);
  const empty = buildGoalAiContext(goal, null, "en");
  assert.match(empty, /Supportive periods are not loaded yet/);
});

test("check-in window count matches dates in the last 30 days", () => {
  const dates = lastNDates(30, "2026-12-27");
  const entries: CheckinEntry[] = [
    { date: "2026-12-27", mood: 4, energy: 4, updatedAt: "x" },
    { date: "2026-11-27", mood: 3, energy: 3, updatedAt: "x" },
    { date: "2026-11-28", mood: 3, energy: 3, updatedAt: "x" },
  ];
  assert.equal(countCheckinsInWindow(entries, dates), 2);
});

test("date formatting is locale-independent in English and Nepali", () => {
  assert.equal(formatLongDate("2026-12-27", "en"), "Sunday, 27 December 2026");
  assert.equal(formatLongDate("2026-12-27", "ne"), "आइतबार, २७ डिसेम्बर २०२६");
  assert.equal(formatShortDate("2027-01-05", "en"), "5 Jan 2027");
  assert.equal(formatShortDate("2027-01-05", "ne"), "५ जनवरी २०२७");
  assert.equal(formatMonthTitle(2026, 12, "en"), "December 2026");
  assert.equal(formatMonthTitle(2026, 12, "ne"), "डिसेम्बर २०२६");
});

test("rhythm cells follow the computed best and avoid windows hour by hour", () => {
  const win = (id: string, start: string, end: string): PlannerWindow => ({
    id,
    label_en: id,
    label_ne: id,
    start,
    end,
    basis_en: "",
    basis_ne: "",
  });
  const cells = rhythmCellsForDay(
    [win("b1", "09:40", "11:20")],
    [win("a1", "15:30", "17:00")],
  );
  assert.equal(cells.length, 24);
  assert.equal(cells[0].kind, "open");
  assert.equal(cells[9].kind, "best");
  assert.equal(cells[10].kind, "best");
  assert.equal(cells[11].kind, "best");
  assert.equal(cells[12].kind, "open");
  assert.equal(cells[15].kind, "avoid");
  assert.equal(cells[16].kind, "avoid");
  assert.equal(cells[17].kind, "open");
  assert.equal(cells.filter((c) => c.kind === "best").length, 3);
  assert.equal(cells.filter((c) => c.kind === "avoid").length, 2);
});

test("rhythm cells stay open when no windows exist and best wins an overlap", () => {
  const open = rhythmCellsForDay([], []);
  assert.ok(open.every((c) => c.kind === "open"));
  const mk = (start: string, end: string): PlannerWindow => ({
    id: start,
    label_en: "",
    label_ne: "",
    start,
    end,
    basis_en: "",
    basis_ne: "",
  });
  const overlap = rhythmCellsForDay([mk("10:00", "12:00")], [mk("11:00", "13:00")]);
  assert.equal(overlap[10].kind, "best");
  assert.equal(overlap[11].kind, "best");
  assert.equal(overlap[12].kind, "avoid");
});
