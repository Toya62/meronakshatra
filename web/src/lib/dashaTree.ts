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
            return {
              key: pdKey,
              title: title(pd.lord, 2),
              start: pd.start,
              end: pd.end,
              isCurrent: samePeriod(dashas.current_pd, pd),
              subs: pd.subs?.map((sd, sdIdx) => ({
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
