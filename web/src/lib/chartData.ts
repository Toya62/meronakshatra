import type { BirthDataInput, ChartData } from "./types.ts";

/**
 * Raw `/chart` payload as the backend actually returns it. The backend
 * `ChartData` (nakshatra/core.py) serializes birth input as `birth_data`
 * and ayanamsa as a plain string plus a numeric `ayanamsa_value`, while
 * the frontend `ChartData` type declares `birth` and
 * `ayanamsa: { name, value }`.
 */
export type RawChartData = Omit<ChartData, "birth" | "ayanamsa"> & {
  birth?: BirthDataInput;
  birth_data?: BirthDataInput;
  ayanamsa?: string | { name: string; value: string };
  ayanamsa_value?: number | string;
};

/**
 * Normalize a raw `/chart` response payload to the `ChartData` shape.
 * Without this, `chart.birth` is `undefined` at runtime and the Kundali
 * JSON export crashes in `buildFormattedChartExport`
 * (`chart.birth.house_system`), silently: `handleDownloadJSON` has no
 * error path, so the button just stops showing "Exporting..." and no
 * file downloads.
 */
/**
 * Bump when the chart payload gains fields the UI depends on, so charts
 * cached in localStorage from an older backend are refreshed once.
 * v2: every Antardasha carries its Pratyantardashas.
 */
export const CHART_CACHE_VERSION = 2;
export const CHART_CACHE_VERSION_KEY = "nakshatra_chart_cache_version";

/** True when at least one Mahadasha has Antardashas that carry Pratyantardashas. */
export function hasCompleteDashaTree(chart: ChartData | null | undefined): boolean {
  const mahadashas = chart?.dashas?.mahadashas;
  if (!Array.isArray(mahadashas) || mahadashas.length === 0) return false;
  const md = mahadashas.find((m) => (m.subs?.length ?? 0) > 0);
  const antardashas = md?.subs ?? [];
  if (antardashas.length === 0) return false;
  return antardashas.every((ad) => (ad.subs?.length ?? 0) > 0);
}

/**
 * A cached chart is reused only when it was written by the current cache
 * version and still carries the full dasha tree. Older caches rendered
 * Antardasha rows with no expandable Pratyantardashas (clicking did nothing),
 * which looked like a broken dasha tree until the chart was cast again.
 */
export function isCachedChartFresh(
  chart: ChartData | null | undefined,
  cachedVersion: string | null | undefined,
): boolean {
  if (!chart || !Array.isArray(chart.planets) || chart.planets.length === 0) return false;
  if (cachedVersion !== String(CHART_CACHE_VERSION)) return false;
  return hasCompleteDashaTree(chart);
}

export function normalizeChartData(data: RawChartData): ChartData {
  const ayanamsaName =
    typeof data.ayanamsa === "string"
      ? data.ayanamsa
      : (data.ayanamsa?.name ?? "jhora_lahiri");
  const ayanamsaValue =
    data.ayanamsa_value ??
    (typeof data.ayanamsa === "object" ? data.ayanamsa?.value : undefined) ??
    "";
  return {
    ...data,
    birth: (data.birth ?? data.birth_data) as BirthDataInput,
    ayanamsa: { name: ayanamsaName, value: String(ayanamsaValue) },
  };
}
