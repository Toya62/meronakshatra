import assert from "node:assert/strict";
import test from "node:test";
import {
  CHART_CACHE_VERSION,
  isCachedChartFresh,
  normalizeChartData,
  type RawChartData,
} from "./chartData.ts";
import {
  attachLazySubs,
  buildSookshmaPeriods,
  buildVimshottariRows,
  canExpandSookshma,
  currentDashaPath,
  firstPratyantardashaKey,
  hasPratyantardashas,
  pickCurrentPathRows,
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

test("every Pratyantardasha expands to Sookshma even when the payload omits them", () => {
  const raw = freshRawChart() as unknown as {
    dashas: { mahadashas: { subs?: { subs?: { subs?: unknown[] }[] }[] }[] };
  };
  // The backend sends Sookshma children only under the running PD; drop the
  // single PD's children so every PD looks like the non-running ones.
  for (const md of raw.dashas.mahadashas) {
    for (const ad of md.subs ?? []) {
      for (const pd of ad.subs ?? []) delete pd.subs;
    }
  }
  const dashas = normalizeChartData(raw as unknown as RawChartData).dashas as VimshottariData;
  const rows = buildVimshottariRows(dashas, (lord) => lord);
  let checked = 0;
  for (const md of rows) {
    for (const ad of md.subs ?? []) {
      for (const pd of ad.subs ?? []) {
        checked += 1;
        assert.equal(pd.subs?.length, 9, `${ad.title} / ${pd.title} cannot expand to Sookshma`);
        const sds = pd.subs!;
        assert.equal(sds[0].title, pd.title);
        assert.equal(sds[0].start.slice(0, 10), pd.start.slice(0, 10));
        assert.equal(sds[sds.length - 1].end.slice(0, 10), pd.end.slice(0, 10));
        for (let i = 1; i < sds.length; i += 1) {
          assert.equal(sds[i].start, sds[i - 1].end);
        }
      }
    }
  }
  assert.ok(checked > 0);
});

test("buildSookshmaPeriods follows the Vimshottari and Yogini cycles", () => {
  const pd = { lord: "Rahu", start: "2026-12-01 06:30:00", end: "2027-01-24 12:00:00" };
  const sds = buildSookshmaPeriods(pd, "vimshottari");
  assert.equal(sds.length, 9);
  assert.equal(sds[0].lord, "Rahu");
  assert.equal(sds[1].lord, "Jupiter");
  assert.equal(sds[0].start, pd.start);
  assert.equal(sds[sds.length - 1].end, pd.end);
  const toMs = (s: string) => Date.parse(`${s.replace(" ", "T")}Z`);
  const total = toMs(pd.end) - toMs(pd.start);
  const first = toMs(sds[0].end) - toMs(sds[0].start);
  assert.ok(Math.abs(first / total - 18 / 120) < 1e-6);

  // The engine's node names still map to Rahu / Ketu.
  const fromNode = buildSookshmaPeriods({ ...pd, lord: "North Node" });
  assert.equal(fromNode[0].lord, "Rahu");

  const yg = buildSookshmaPeriods(
    { lord: "Moon", start: "2026-01-01 00:00:00", end: "2026-01-11 00:00:00" },
    "yogini",
  );
  assert.equal(yg.length, 8);
  assert.equal(yg[0].yogini, "Mangala");
  assert.equal(yg[1].lord, "Sun");
  assert.equal(yg[0].start, "2026-01-01 00:00:00");
  assert.equal(yg[yg.length - 1].end, "2026-01-11 00:00:00");
  const yTotal = 10 * 86400000;
  const yFirst = toMs(yg[0].end) - toMs(yg[0].start);
  assert.ok(Math.abs(yFirst / yTotal - 1 / 36) < 1e-6);
  assert.deepEqual(buildSookshmaPeriods({ ...pd, lord: "Unknown" }), []);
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

test("Sookshma children are built lazily, cached, and only on first read", () => {
  let builds = 0;
  const holder: { subs?: string[] } = {};
  attachLazySubs(holder, () => {
    builds += 1;
    return ["child"];
  });
  assert.equal(builds, 0, "attachLazySubs must not build children up front");
  assert.deepEqual(holder.subs, ["child"]);
  assert.deepEqual(holder.subs, ["child"]);
  assert.equal(builds, 1, "children must be cached after the first read");

  const dashas = normalizeChartData(freshRawChart()).dashas as VimshottariData;
  const rows = buildVimshottariRows(dashas, (lord) => lord);
  let checked = 0;
  for (const md of rows) {
    for (const ad of md.subs ?? []) {
      for (const pd of ad.subs ?? []) {
        checked += 1;
        assert.equal(typeof Object.getOwnPropertyDescriptor(pd, "subs")?.get, "function");
        assert.equal(pd.hasChildren, true);
        const first = pd.subs!;
        // The fixture sends one Sookshma child under the running PD; the other
        // PDs derive the full nine-lord cycle.
        assert.ok(first.length > 0);
        assert.equal(pd.subs, first, "Sookshma rows must be cached per PD row");
      }
    }
  }
  assert.ok(checked > 0);
});

test("canExpandSookshma rejects unknown lords and empty spans", () => {
  assert.equal(
    canExpandSookshma({ lord: "Rahu", start: "2026-12-01 06:30:00", end: "2027-01-24 12:00:00" }),
    true,
  );
  assert.equal(
    canExpandSookshma({ lord: "North Node", start: "2026-12-01", end: "2027-01-24" }),
    true,
  );
  assert.equal(canExpandSookshma({ lord: "Unknown", start: "2026-01-01", end: "2026-02-01" }), false);
  assert.equal(canExpandSookshma({ lord: "Sun", start: "2026-02-01", end: "2026-01-01" }), false);
  assert.equal(canExpandSookshma({ lord: "Moon", start: "2026-01-01", end: "2026-02-01" }, "yogini"), true);
});

test("pickCurrentPathRows returns only the running MD -> AD -> PD -> Sookshma chain", () => {
  const dashas = normalizeChartData(freshRawChart()).dashas as VimshottariData;
  const rows = buildVimshottariRows(dashas, (lord) => lord);
  const path = currentDashaPath(dashas);
  assert.ok(path?.mdKey && path.adKey && path.pdKey);

  const picked = pickCurrentPathRows(rows, path);
  assert.equal(picked.length, 1);
  assert.equal(picked[0].key, path.mdKey);
  const md = picked[0];
  assert.equal(md.subs?.length, 1);
  assert.equal(md.subs?.[0].key, path.adKey);
  assert.equal(md.subs?.[0].subs?.length, 1);
  const pd = md.subs?.[0].subs?.[0];
  assert.equal(pd?.key, path.pdKey);
  // The fixture sends one Sookshma child for the running PD, so it is reused.
  assert.equal(pd?.subs?.length, 1, "the running PD still shows its Sookshma children");
  // The picked copies must not share the AD array with the full tree.
  assert.notEqual(md.subs, rows.find((row) => row.key === path.mdKey)?.subs);

  assert.deepEqual(pickCurrentPathRows(rows, null), []);
  assert.deepEqual(pickCurrentPathRows(rows, { mdKey: "missing", adKey: null, pdKey: null }), []);
});
