import type { VimshottariData } from "./types.ts";

/**
 * Pure helpers for the Vimshottari dasha tree. They are kept free of React
 * and network code so the stale-cache regression test can drive the same
 * tree and expansion logic the Dasha view uses.
 */

export interface DashaTreeSdRow {
  key: string;
  title: string;
  start: string;
  end: string;
  isCurrent: boolean;
}

export interface DashaTreePdRow extends DashaTreeSdRow {
  subs?: DashaTreeSdRow[];
}

export interface DashaTreeAdRow extends DashaTreeSdRow {
  subs?: DashaTreePdRow[];
}

export interface DashaTreeRow extends DashaTreeSdRow {
  durationYears?: number;
  subs?: DashaTreeAdRow[];
}

/**
 * The dasha engine names the lunar nodes "North Node" / "South Node".
 * The UI always uses the Vedic names Rahu and Ketu.
 */
export function canonicalPlanetName(name: string): string {
  if (name === "North Node" || name === "Rahu") return "Rahu";
  if (name === "South Node" || name === "Ketu") return "Ketu";
  return name;
}

/** level: 0 = Mahadasha, 1 = Antardasha, 2 = Pratyantardasha, 3 = Sookshma. */
export type DashaTitleFn = (lord: string, level: 0 | 1 | 2 | 3) => string;

export type DashaCycle = "vimshottari" | "yogini";

interface CycleLord {
  lord: string;
  years: number;
  yogini?: string;
}

const SOOKSHMA_CYCLES: Record<DashaCycle, readonly CycleLord[]> = {
  vimshottari: [
    { lord: "Ketu", years: 7 },
    { lord: "Venus", years: 20 },
    { lord: "Sun", years: 6 },
    { lord: "Moon", years: 10 },
    { lord: "Mars", years: 7 },
    { lord: "Rahu", years: 18 },
    { lord: "Jupiter", years: 16 },
    { lord: "Saturn", years: 19 },
    { lord: "Mercury", years: 17 },
  ],
  yogini: [
    { lord: "Moon", years: 1, yogini: "Mangala" },
    { lord: "Sun", years: 2, yogini: "Pingala" },
    { lord: "Jupiter", years: 3, yogini: "Dhanya" },
    { lord: "Mars", years: 4, yogini: "Bhramari" },
    { lord: "Mercury", years: 5, yogini: "Bhadrika" },
    { lord: "Saturn", years: 6, yogini: "Ulka" },
    { lord: "Venus", years: 7, yogini: "Siddha" },
    { lord: "Rahu", years: 8, yogini: "Sankata" },
  ],
};

export interface SookshmaPeriod {
  lord: string;
  yogini?: string;
  start: string;
  end: string;
}

const WALL_CLOCK_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;

function parseWallClockMs(value: string): number | null {
  const match = WALL_CLOCK_RE.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour ?? 0),
    Number(minute ?? 0),
    Number(second ?? 0),
  );
}

function formatWallClockMs(ms: number): string {
  const date = new Date(Math.floor(ms / 1000) * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

/**
 * Sookshma dashas (level 4) under a Pratyantardasha. The backend sends
 * Sookshma children only for the running Pratyantardasha to keep the chart
 * payload small, so the UI derives the same classical cycle for every
 * Pratyantardasha: lords cycle from the parent lord, each takes
 * years / total-cycle-years of the parent span, and the last end is pinned
 * to the parent end. Wall-clock times are computed as UTC so DST rules of
 * the browser timezone never shift the result.
 */
export function buildSookshmaPeriods(
  pd: { lord: string; start: string; end: string },
  cycle: DashaCycle = "vimshottari",
): SookshmaPeriod[] {
  const lords = SOOKSHMA_CYCLES[cycle];
  const startMs = parseWallClockMs(pd.start);
  const endMs = parseWallClockMs(pd.end);
  if (startMs === null || endMs === null || endMs <= startMs) return [];
  const lord = canonicalPlanetName(pd.lord);
  const startIdx = lords.findIndex((item) => item.lord === lord);
  if (startIdx < 0) return [];
  const totalYears = lords.reduce((sum, item) => sum + item.years, 0);
  const spanMs = endMs - startMs;
  const periods: SookshmaPeriod[] = [];
  let cursor = startMs;
  for (let offset = 0; offset < lords.length; offset += 1) {
    const item = lords[(startIdx + offset) % lords.length];
    const next =
      offset === lords.length - 1 ? endMs : cursor + spanMs * (item.years / totalYears);
    periods.push({
      lord: item.lord,
      ...(item.yogini ? { yogini: item.yogini } : {}),
      start: formatWallClockMs(cursor),
      end: formatWallClockMs(next),
    });
    cursor = next;
  }
  return periods;
}

const samePeriod = (
  a?: { lord: string; start: string } | null,
  b?: { lord: string; start: string } | null,
): boolean => Boolean(a && b && a.lord === b.lord && a.start === b.start);

export function buildVimshottariRows(
  dashas: VimshottariData,
  title: DashaTitleFn = (lord) => lord,
): DashaTreeRow[] {
  return (dashas.mahadashas ?? []).map((md, mdIdx) => {
    const mdKey = `vim-${md.lord}-${md.start}-${mdIdx}`;
    return {
      key: mdKey,
      title: title(md.lord, 0),
      start: md.start,
      end: md.end,
      durationYears: md.duration_years,
      isCurrent: samePeriod(dashas.current_md, md),
      subs: md.subs?.map((ad, adIdx) => {
        const adKey = `${mdKey}-ad-${adIdx}`;
        return {
          key: adKey,
          title: title(ad.lord, 1),
          start: ad.start,
          end: ad.end,
          isCurrent: samePeriod(dashas.current_ad, ad),
          subs: ad.subs?.map((pd, pdIdx) => {
            const pdKey = `${adKey}-pd-${pdIdx}`;
            const sds: SookshmaPeriod[] = pd.subs?.length
              ? pd.subs.map((sd) => ({ lord: sd.lord, start: sd.start, end: sd.end }))
              : buildSookshmaPeriods(pd, "vimshottari");
            return {
              key: pdKey,
              title: title(pd.lord, 2),
              start: pd.start,
              end: pd.end,
              isCurrent: samePeriod(dashas.current_pd, pd),
              subs: sds.map((sd, sdIdx) => ({
                key: `${pdKey}-sd-${sdIdx}`,
                title: title(sd.lord, 3),
                start: sd.start,
                end: sd.end,
                isCurrent: samePeriod(dashas.current_sd, sd),
              })),
            };
          }),
        };
      }),
    };
  });
}

/** Add or remove one expansion key. A Set keeps sibling rows independent. */
export function toggleExpandedKey(set: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

export interface CurrentDashaPath {
  mdKey: string | null;
  adKey: string | null;
  pdKey: string | null;
}

/**
 * Keys for the running Mahadasha, Antardasha and Pratyantardasha. Missing
 * levels return null instead of guessing a key.
 */
export function currentDashaPath(
  dashas: VimshottariData | null | undefined,
): CurrentDashaPath | null {
  if (!dashas) return null;
  const mdIdx = dashas.mahadashas.findIndex((md) => samePeriod(dashas.current_md, md));
  if (mdIdx < 0) return null;
  const md = dashas.mahadashas[mdIdx];
  const mdKey = `vim-${md.lord}-${md.start}-${mdIdx}`;
  const adIdx = (md.subs ?? []).findIndex((ad) => samePeriod(dashas.current_ad, ad));
  if (adIdx < 0) return { mdKey, adKey: null, pdKey: null };
  const ad = md.subs![adIdx];
  const adKey = `${mdKey}-ad-${adIdx}`;
  const pdIdx = (ad.subs ?? []).findIndex((pd) => samePeriod(dashas.current_pd, pd));
  const pdKey = pdIdx >= 0 ? `${adKey}-pd-${pdIdx}` : null;
  return { mdKey, adKey, pdKey };
}

/** True when the Antardasha row under the given Mahadasha has Pratyantardashas. */
export function hasPratyantardashas(
  rows: DashaTreeRow[],
  mdKey: string,
  adKey: string,
): boolean {
  const row = rows.find((item) => item.key === mdKey);
  const sub = row?.subs?.find((item) => item.key === adKey);
  return (sub?.subs?.length ?? 0) > 0;
}

/** Key of the first Pratyantardasha under an Antardasha, or null. */
export function firstPratyantardashaKey(
  rows: DashaTreeRow[],
  mdKey: string,
  adKey: string,
): string | null {
  const row = rows.find((item) => item.key === mdKey);
  const sub = row?.subs?.find((item) => item.key === adKey);
  return sub?.subs?.[0]?.key ?? null;
}
