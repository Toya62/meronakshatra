import type { ChartData, DashaPeriod, VimshottariData } from "./types.ts";

export interface ExtendedExportSections {
  extendedDashas?: unknown | null;
  doshas?: unknown | null;
  specialLagnas?: unknown | null;
  varshaphal?: unknown | null;
  varshaphalNextYear?: unknown | null;
  chakra?: unknown | null;
  remedies?: unknown | null;
  predictions?: unknown | null;
  rashiFal?: unknown | null;
  /** 180-day transit scan, fetched when the file is exported. */
  transitWindow?: unknown | null;
  /** Names of sections that could not be loaded for this export. */
  warnings?: string[];
}

// The export is made for an AI reader, so it is kept small. Every
// Vimshottari Mahadasha and Antardasha is exported, but Pratyantardashas
// stay only under the running MD/AD. Other dasha systems keep Mahadasha
// dates only. Nested sub-period trees made the file about 400 KB before.
const CURRENT_POINTERS = ["current_md", "current_ad", "current_pd", "current_sd"] as const;

function periodKey(period: DashaPeriod): string {
  return `${period.lord}|${period.start}`;
}

function basePeriod(period: DashaPeriod): DashaPeriod {
  return { lord: period.lord, start: period.start, end: period.end };
}

// Keep subs only where `keepSubs` says so. Depth 1 is a mahadasha, depth 2
// an antardasha, depth 3 a pratyantardasha. The input is not changed.
function compactPeriod(
  period: DashaPeriod,
  depth: number,
  currentKeys: Set<string>,
  maxDepth: number
): DashaPeriod {
  const copy = basePeriod(period);
  if (period.subs?.length && (depth < maxDepth || currentKeys.has(periodKey(period)))) {
    copy.subs = period.subs.map((sub) => compactPeriod(sub, depth + 1, currentKeys, maxDepth));
  }
  return copy;
}

function currentKeysOf(system: Record<string, unknown>): Set<string> {
  const keys = new Set<string>();
  for (const ptr of CURRENT_POINTERS) {
    const p = system[ptr] as DashaPeriod | undefined;
    if (p?.lord && p.start) keys.add(periodKey(p));
  }
  return keys;
}

function compactVimshottari(dashas: VimshottariData): VimshottariData {
  const system = dashas as unknown as Record<string, unknown>;
  // All mahadashas and antardashas stay. Pratyantardashas stay only under
  // the running MD/AD chain, so current timing keeps its full detail.
  const mahadashas = dashas.mahadashas.map((md) => compactPeriod(md, 1, currentKeysOf(system), 2));
  const out: VimshottariData = {
    ...dashas,
    mahadashas,
  };
  for (const ptr of CURRENT_POINTERS) {
    const p = dashas[ptr];
    if (p) out[ptr] = basePeriod(p);
  }
  return out;
}

// Window every dasha system in the extended report, whichever key it sits
// under (yogini, tribhagi_balanced, tribhagi_unbalanced, ...). These are
// extra systems, so the export keeps only their mahadasha dates and the
// running periods, not the nested sub-periods.
function compactExtendedDashas(extended: unknown | null | undefined): unknown | null {
  if (!extended || typeof extended !== "object") return extended ?? null;
  const out: Record<string, unknown> = { ...(extended as Record<string, unknown>) };
  for (const [key, system] of Object.entries(extended as Record<string, unknown>)) {
    if (!system || typeof system !== "object") continue;
    const sys = system as Record<string, unknown>;
    const next: Record<string, unknown> = { ...sys };
    let changed = false;
    if (Array.isArray(sys.mahadashas)) {
      // maxDepth 1: keep mahadasha dates only, no antardashas.
      next.mahadashas = (sys.mahadashas as DashaPeriod[]).map((md) =>
        compactPeriod(md, 1, new Set(), 1)
      );
      changed = true;
    }
    for (const ptr of CURRENT_POINTERS) {
      const p = sys[ptr];
      if (p && typeof p === "object") {
        next[ptr] = basePeriod(p as DashaPeriod);
        changed = true;
      }
    }
    if (changed) out[key] = next;
  }
  return out;
}

// The chart's own transit block scans 30 days from chart calculation time.
// When the export has a fresh 180-day scan, put it in place of that window
// so the file matches the Timing tab.
function mergeTransitWindow(chartTransits: unknown, transitWindow: unknown): unknown {
  if (!transitWindow) return chartTransits ?? null;
  if (chartTransits && typeof chartTransits === "object" && !Array.isArray(chartTransits)) {
    return { ...(chartTransits as Record<string, unknown>), window: transitWindow };
  }
  return { window: transitWindow };
}

interface KakshyaRow {
  sign?: string;
  kakshyas?: Array<{ lord: string; bindus: number }>;
}

// The full kakshya table repeats the 8 lord names and sign names in 84
// row objects. Store the names once and keep only the bindus as arrays.
function compactKakshya(ashtakavarga: ChartData["ashtakavarga"]): ChartData["ashtakavarga"] | null {
  if (!ashtakavarga) return null;
  const copy = { ...ashtakavarga } as Record<string, unknown>;
  const kakshya = copy.kakshya;
  if (!kakshya || typeof kakshya !== "object" || Array.isArray(kakshya)) {
    return copy as unknown as ChartData["ashtakavarga"];
  }
  let lords: string[] = [];
  let signs: string[] = [];
  const bindus: Record<string, number[][]> = {};
  for (const [planet, rows] of Object.entries(kakshya as Record<string, unknown>)) {
    if (!Array.isArray(rows)) return copy as unknown as ChartData["ashtakavarga"];
    const planetSigns: string[] = [];
    const planetBindus: number[][] = [];
    for (const row of rows as KakshyaRow[]) {
      if (!row || !Array.isArray(row.kakshyas) || typeof row.sign !== "string") {
        return copy as unknown as ChartData["ashtakavarga"];
      }
      if (lords.length === 0) lords = row.kakshyas.map((k) => k.lord);
      planetSigns.push(row.sign);
      planetBindus.push(row.kakshyas.map((k) => k.bindus));
    }
    if (signs.length === 0) signs = planetSigns;
    // A different sign order would make the shared sign list wrong: keep
    // the original table for this chart.
    if (planetSigns.join(",") !== signs.join(",")) {
      return copy as unknown as ChartData["ashtakavarga"];
    }
    bindus[planet] = planetBindus;
  }
  copy.kakshya = { lords, signs, bindus };
  return copy as unknown as ChartData["ashtakavarga"];
}

// Remove null and undefined values so empty sections and empty fields do
// not take space in the file.
function dropEmpty(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== null && v !== undefined)
      .map((v) => dropEmpty(v));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === null || v === undefined) continue;
      out[key] = dropEmpty(v);
    }
    return out;
  }
  return value;
}

export function buildFormattedChartExport(
  chart: ChartData,
  extended: ExtendedExportSections = {}
) {
  const moon = chart.planets.find((p) => p.name === "Moon") ?? null;
  const houseSystem = chart.house_system ?? chart.birth.house_system ?? "WholeSign";

  const payload = {
    schema: "nakshatra.chart.v4",
    exported_at: new Date().toISOString(),
    calculation_time: chart.calculation_time ?? null,
    limits: {
      dashas:
        "Vimshottari: every mahadasha and antardasha; pratyantardashas only under the running MD/AD. Yogini and Tribhagi: every mahadasha date and the running periods only.",
      transits:
        "transits.window is a 180-day scan from the export time. sade_sati_periods and double_transit_windows cover a wider range.",
      varshaphal: "varshaphal is the current year and varshaphal_next_year is the next year.",
      ashtakavarga:
        "ashtakavarga.kakshya.bindus gives 8 bindus per sign for each planet; the 8 positions follow kakshya.lords and the signs follow kakshya.signs.",
      dropped: "Null and empty fields are not included.",
      warnings:
        "If a section could not load, its name is listed in warnings and that section is missing.",
    },
    warnings: extended.warnings?.length ? extended.warnings : null,
    native: chart.birth,
    lineage: {
      zodiac: chart.zodiac ?? "Sidereal",
      ayanamsa: chart.ayanamsa.name,
      ayanamsa_value: chart.ayanamsa.value,
      house_system: houseSystem,
    },
    lagna_and_moon: {
      ascendant: chart.ascendant,
      midheaven: chart.midheaven ?? null,
      moon,
      rahu: chart.rahu,
      ketu: chart.ketu,
    },
    planets: chart.planets,
    houses: chart.houses,
    vargas: chart.vargas ?? null,
    d10_chart: chart.d10_chart ?? null,
    panchanga: chart.panchanga ?? null,
    shadbala: chart.shadbala ?? null,
    upagrahas: chart.upagrahas ?? null,
    yogas: chart.yogas ?? null,
    dashas: {
      vimshottari: chart.dashas ? compactVimshottari(chart.dashas) : null,
      extended: compactExtendedDashas(extended.extendedDashas),
    },
    ashtakavarga: compactKakshya(chart.ashtakavarga),
    sav: chart.ashtakavarga?.sarvashtakavarga ?? null,
    western_aspects: chart.aspects ?? null,
    vedic_aspects: chart.vedic_aspects ?? [],
    transits: mergeTransitWindow(chart.transits, extended.transitWindow),
    doshas: extended.doshas ?? null,
    specialLagnas: extended.specialLagnas ?? null,
    varshaphal: extended.varshaphal ?? null,
    varshaphal_next_year: extended.varshaphalNextYear ?? null,
    chakra: extended.chakra ?? null,
    remedies: extended.remedies ?? null,
    predictions: extended.predictions ?? null,
    rashi_fal: extended.rashiFal ?? null,
    kp: chart.kp ?? null,
    bhava_chalit: chart.bhava_chalit ?? null,
    lal_kitab: chart.lal_kitab ?? null,
  };

  return dropEmpty(payload) as typeof payload;
}
