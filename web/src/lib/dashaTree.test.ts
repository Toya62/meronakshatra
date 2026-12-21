import assert from "node:assert/strict";
import test from "node:test";
import {
  CHART_CACHE_VERSION,
  isCachedChartFresh,
  normalizeChartData,
  type RawChartData,
} from "./chartData.ts";
import {
  buildVimshottariRows,
  currentDashaPath,
  firstPratyantardashaKey,
  hasPratyantardashas,
  toggleExpandedKey,
} from "./dashaTree.ts";
import type { VimshottariData } from "./types.ts";

const AD = (lord: string, start: string, end: string, withPds: boolean) => ({
  lord,
  start,
  end,
  subs: withPds
    ? [
        { lord: "Ketu", start, end: "2000-02-01" },
        { lord: "Venus", start: "2000-02-01", end },
      ]
    : undefined,
});

/**
 * Shape of the payload cached by the previous release: Mahadashas and
 * Antardashas are present, but Antardashas carry no Pratyantardasha children.
 */
function oldCachedChart(): RawChartData {
  const mahadashas = [
    {
      lord: "Ketu",
      start: "2000-01-01",
      end: "2007-01-01",
      subs: [
        AD("Ketu", "2000-01-01", "2000-05-01", false),
        AD("Venus", "2000-05-01", "2002-01-01", false),
      ],
    },
    {
      lord: "Venus",
      start: "2007-01-01",
      end: "2027-01-01",
      subs: [AD("Venus", "2007-01-01", "2010-01-01", false)],
    },
  ];
  const dashas = {
    birth_nakshatra: "Ashwini",
    birth_nakshatra_lord: "Ketu",
    balance_lord: "Ketu",
    balance_years: 1.5,
    mahadashas,
    current_md: { lord: "Ketu", start: "2000-01-01", end: "2007-01-01" },
    current_ad: { lord: "Ketu", start: "2000-01-01", end: "2000-05-01" },
    current_pd: null,
  };
  return {
    birth_data: {
      year: 2000,
      month: 1,
      day: 1,
      hour: 12,
      minute: 0,
      latitude: 18.5204,
      longitude: 73.8567,
      timezone: "Asia/Kolkata",
      place_name: "Pune, Maharashtra, India",
    },
    ayanamsa: "jhora_lahiri",
    ayanamsa_value: "23.85",
    planets: [{ name: "Moon" }],
    dashas,
  } as unknown as RawChartData;
}

/** Fresh payload from the current backend: every Antardasha has PD and SD children. */
function freshRawChart(): RawChartData {
  const raw = oldCachedChart() as unknown as Record<string, unknown>;
  const mahadashas = (
    raw.dashas as { mahadashas: { lord: string; start: string; end: string }[] }
  ).mahadashas.map((md) => ({
    ...md,
    subs: [AD(md.lord, md.start, md.end, false)].map((ad, i) => {
      const adStart = i === 0 ? ad.start : md.start;
      return {
        lord: ad.lord,
        start: adStart,
        end: ad.end,
        subs: [
          {
            lord: "Ketu",
            start: adStart,
            end: md.end,
            subs: [{ lord: "Ketu", start: adStart, end: md.end }],
          },
        ],
      };
    }),
  }));
  return {
    ...raw,
    dashas: {
      ...(raw.dashas as Record<string, unknown>),
      birth_nakshatra: "Ashwini",
      balance_lord: "Ketu",
      balance_years: 1.5,
      mahadashas,
      current_md: { lord: "Ketu", start: "2000-01-01", end: "2007-01-01" },
      current_ad: { lord: "Ketu", start: "2000-01-01", end: "2007-01-01" },
      current_pd: { lord: "Ketu", start: "2000-01-01", end: "2000-02-01" },
    },
  } as unknown as RawChartData;
}

test("stale cached chart without PD children is rejected and refreshed", () => {
  const stale = normalizeChartData(oldCachedChart());

  // Old cache version or an incomplete tree must never be reused.
  assert.equal(isCachedChartFresh(stale, "1"), false);
  assert.equal(isCachedChartFresh(stale, String(CHART_CACHE_VERSION)), false);

  // The stale tree has Antardasha rows but no expandable PD children.
  const staleRows = buildVimshottariRows(stale.dashas as VimshottariData, (lord, level) =>
    level === 0 ? `${lord} Mahadasha` : lord,
  );
  const stalePath = currentDashaPath(stale.dashas as VimshottariData);
  assert.ok(stalePath?.mdKey && stalePath.adKey);
  assert.equal(hasPratyantardashas(staleRows, stalePath.mdKey, stalePath.adKey), false);
  assert.equal(firstPratyantardashaKey(staleRows, stalePath.mdKey, stalePath.adKey), null);

  // Refresh: raw backend payload is normalized and now passes the cache guard.
  const refreshed = normalizeChartData(freshRawChart());
  const dashas = refreshed.dashas as VimshottariData;
  assert.equal(isCachedChartFresh(refreshed, String(CHART_CACHE_VERSION)), true);
  assert.equal(refreshed.birth.place_name, "Pune, Maharashtra, India");

  const rows = buildVimshottariRows(dashas, (lord, level) =>
    level === 0 ? `${lord} Mahadasha` : lord,
  );
  const path = currentDashaPath(dashas);
  assert.ok(path?.mdKey && path.adKey && path.pdKey);

  // Antardasha expansion works from the refreshed state and shows PD children.
  let expandedSubs = new Set<string>();
  expandedSubs = toggleExpandedKey(expandedSubs, path.adKey);
  assert.equal(expandedSubs.has(path.adKey), true);
  assert.equal(hasPratyantardashas(rows, path.mdKey, path.adKey), true);
  const firstPdKey = firstPratyantardashaKey(rows, path.mdKey, path.adKey);
  assert.ok(firstPdKey);
  const mdRow = rows.find((row) => row.key === path.mdKey);
  const adRow = mdRow?.subs?.find((row) => row.key === path.adKey);
  assert.ok((adRow?.subs?.length ?? 0) > 0);

  // Pratyantardasha expansion works too: every PD carries Sookshma children.
  const pdRow = adRow?.subs?.find((row) => row.key === path.pdKey);
  assert.ok(pdRow);
  assert.ok((pdRow?.subs?.length ?? 0) > 0);
  let expandedPds = new Set<string>();
  expandedPds = toggleExpandedKey(expandedPds, pdRow!.key);
  assert.equal(expandedPds.has(pdRow!.key), true);

  // Collapsing the Antardasha removes only its key.
  expandedSubs = toggleExpandedKey(expandedSubs, path.adKey);
  assert.equal(expandedSubs.has(path.adKey), false);

  // Every Antardasha in the refreshed chart has Pratyantardashas.
  for (const md of rows) {
    for (const ad of md.subs ?? []) {
      assert.ok((ad.subs?.length ?? 0) > 0, `${md.title} / ${ad.title} has no PD children`);
    }
  }
});

test("currentDashaPath returns null keys when the running AD is missing", () => {
  const dashas = normalizeChartData(oldCachedChart()).dashas as VimshottariData;
  const path = currentDashaPath({
    ...dashas,
    current_ad: { lord: "Mars", start: "2099-01-01", end: "2099-02-01" },
  });
  assert.ok(path?.mdKey);
  assert.equal(path?.adKey, null);
  assert.equal(path?.pdKey, null);
  assert.equal(currentDashaPath(null), null);
});
