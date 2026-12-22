import assert from "node:assert/strict";
import test from "node:test";
import { buildFormattedChartExport } from "./exportChartJson.ts";
import type { ChartData, VimshottariData } from "./types.ts";

test("buildFormattedChartExport includes all sections and correct settings", () => {
  const sampleChart: ChartData = {
    birth: {
      year: 1990,
      month: 5,
      day: 15,
      hour: 14,
      minute: 30,
      second: 0,
      latitude: 27.7172,
      longitude: 85.324,
      timezone: "Asia/Kathmandu",
      place_name: "Kathmandu, Nepal",
      house_system: "WholeSign",
      birth_time_known: true,
      birth_time_confidence: "approximate",
    },
    ayanamsa: { name: "jhora_lahiri", value: "23.72" },
    calculation_time: "2026-12-22T21:58:24.238224Z",
    zodiac: "sidereal",
    house_system: "Placidus",
    ascendant: {
      longitude: 155.75,
      sign: "Virgo",
      degree_in_sign: 5.75,
      nakshatra: "Uttara Phalguni",
      pada: 3,
      nakshatra_lord: "Sun",
    },
    midheaven: {
      name: "Midheaven",
      longitude: 29.15,
      latitude: 0,
      speed: 0,
      sign: "Aries",
      degree_in_sign: 29.15,
      nakshatra: "Krittika",
      pada: 1,
      nakshatra_lord: "Sun",
      house: 8,
      retrograde: false,
    },
    rahu: {
      name: "Rahu",
      sign: "Capricorn",
      degree_in_sign: 16.0,
      nakshatra: "Shravana",
      pada: 2,
      house: 5,
      longitude: 286.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Moon",
      retrograde: true,
    },
    ketu: {
      name: "Ketu",
      sign: "Cancer",
      degree_in_sign: 16.0,
      nakshatra: "Pushya",
      pada: 4,
      house: 11,
      longitude: 106.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Saturn",
      retrograde: true,
    },
    planets: [
      {
        name: "Moon",
        sign: "Capricorn",
        degree_in_sign: 10.9,
        nakshatra: "Shravana",
        pada: 1,
        house: 5,
        longitude: 280.9,
        latitude: 0,
        speed: 13.1,
        nakshatra_lord: "Moon",
        retrograde: false,
      },
    ],
    houses: [],
    aspects: [
      {
        planet1: "Sun",
        planet2: "Moon",
        aspect_type: "Square",
        orb: 2.1,
        applying: true,
        exact_degree: 90,
      },
    ],
    vedic_aspects: [],
    dashas: {
      birth_nakshatra: "Shravana",
      birth_nakshatra_lord: "Moon",
      balance_lord: "Moon",
      balance_years: 9.3,
      mahadashas: [],
    },
    vargas: { D1: {}, D9: {} },
    ashtakavarga: {
      sarvashtakavarga: [28, 30, 25, 31, 29, 27, 26, 32, 28, 30, 26, 25],
      bhinnashtakavarga: {},
      kakshya: {
        Sun: [{ sign: "Aries", kakshyas: [{ lord: "Mars", bindus: 1 }] }],
      },
    },
    panchanga: { tithi: { name: "Dashami" } },
    shadbala: { Sun: { total_rupas: 6.2 } },
    upagrahas: { Gulika: { sign: "Leo" } },
    yogas: { active_yogas: ["Budhaditya"] },
    transits: { sade_sati: { is_active: false, phase: "None" }, window: { days_scanned: 30 } },
    kp: { sub_lord: "Venus" },
    bhava_chalit: { houses: [] },
    lal_kitab: { remedies: [] },
  };

  const transitWindow = { days_scanned: 180, events: [{ event_type: "Ingress" }] };
  const out = buildFormattedChartExport(sampleChart, {
    extendedDashas: { yogini: [] },
    doshas: { mangalik: false },
    specialLagnas: { hora_lagna: "Leo" },
    varshaphal: { target_year: 2026 },
    varshaphalNextYear: { target_year: 2027 },
    chakra: { ghati_count: 24 },
    remedies: { total_afflictions: 2 },
    predictions: { career: { promise_tier: "Favorable" } },
    rashiFal: { period: "daily" },
    transitWindow,
    warnings: ["remedies"],
  });

  assert.equal(out.schema, "nakshatra.chart.v4");
  assert.equal(out.calculation_time, "2026-12-22T21:58:24.238224Z");
  // Top-level house_system wins over the birth-data copy.
  assert.equal(out.lineage.house_system, "Placidus");
  assert.equal(out.lineage.ayanamsa, "jhora_lahiri");
  assert.equal(out.lineage.zodiac, "sidereal");
  assert.equal(out.native.birth_time_known, true);
  assert.equal(out.native.birth_time_confidence, "approximate");
  assert.equal(out.lagna_and_moon.moon?.sign, "Capricorn");
  assert.equal(out.lagna_and_moon.midheaven?.sign, "Aries");
  assert.deepEqual(out.sav, [28, 30, 25, 31, 29, 27, 26, 32, 28, 30, 26, 25]);
  // Kakshya is kept in a compact form: names once, bindus as arrays.
  assert.deepEqual(out.ashtakavarga?.kakshya, {
    lords: ["Mars"],
    signs: ["Aries"],
    bindus: { Sun: [[1]] },
  });
  assert.equal(out.western_aspects?.[0].aspect_type, "Square");
  assert.deepEqual(out.panchanga, { tithi: { name: "Dashami" } });
  assert.deepEqual(out.shadbala, { Sun: { total_rupas: 6.2 } });
  assert.deepEqual(out.upagrahas, { Gulika: { sign: "Leo" } });
  assert.deepEqual(out.yogas, { active_yogas: ["Budhaditya"] });
  assert.deepEqual(out.doshas, { mangalik: false });
  assert.deepEqual(out.dashas.extended, { yogini: [] });
  // The 30-day chart window is replaced by the fresh 180-day scan.
  const transits = out.transits as Record<string, unknown>;
  assert.equal((transits.window as { days_scanned: number }).days_scanned, 180);
  assert.deepEqual(transits.sade_sati, { is_active: false, phase: "None" });
  assert.equal((out.varshaphal as { target_year: number }).target_year, 2026);
  assert.equal((out.varshaphal_next_year as { target_year: number }).target_year, 2027);
  assert.deepEqual(out.chakra, { ghati_count: 24 });
  assert.deepEqual(out.remedies, { total_afflictions: 2 });
  assert.deepEqual(out.predictions, { career: { promise_tier: "Favorable" } });
  assert.deepEqual(out.rashi_fal, { period: "daily" });
  assert.deepEqual(out.warnings, ["remedies"]);
  assert.deepEqual(out.kp, { sub_lord: "Venus" });
  assert.deepEqual(out.bhava_chalit, { houses: [] });
  assert.deepEqual(out.lal_kitab, { remedies: [] });
});

test("buildFormattedChartExport keeps every dasha date and limits nested detail", () => {
  const dashas: VimshottariData = {
    birth_nakshatra: "Shravana",
    birth_nakshatra_lord: "Moon",
    balance_lord: "Moon",
    balance_years: 9.3,
    mahadashas: [
      {
        lord: "Ketu",
        start: "1997-05-22 04:53:00",
        end: "2004-05-22 04:53:00",
        level: 1,
        duration_years: 7,
        subs: [
          { lord: "Ketu", start: "1997-05-22 04:53:00", end: "1997-10-22 04:53:00", level: 2 },
        ],
      },
      {
        lord: "Mercury",
        start: "2016-09-22 04:53:00",
        end: "2033-09-22 04:53:00",
        subs: [
          { lord: "Saturn", start: "2016-09-22 04:53:00", end: "2017-09-22 04:53:00" },
          { lord: "Mercury", start: "2017-09-22 04:53:00", end: "2019-09-22 04:53:00" },
          { lord: "Ketu", start: "2019-09-22 04:53:00", end: "2020-09-22 04:53:00" },
        ],
      },
      {
        lord: "Venus",
        start: "2040-09-22 04:53:00",
        end: "2060-09-22 04:53:00",
        subs: [{ lord: "Venus", start: "2040-09-22 04:53:00", end: "2043-09-22 04:53:00" }],
      },
    ],
    current_md: {
      lord: "Mercury",
      start: "2016-09-22 04:53:00",
      end: "2033-09-22 04:53:00",
      subs: [{ lord: "Mercury", start: "2017-09-22 04:53:00", end: "2019-09-22 04:53:00" }],
    },
  };

  const chart: ChartData = {
    birth: {
      year: 1997,
      month: 5,
      day: 22,
      hour: 4,
      minute: 53,
      second: 0,
      latitude: 27.7,
      longitude: 83.48,
      timezone: "Asia/Kathmandu",
      place_name: "Palpa, Nepal",
      house_system: "WholeSign",
    },
    ayanamsa: { name: "jhora_lahiri", value: "23.72" },
    ascendant: {
      longitude: 15.0,
      sign: "Aries",
      degree_in_sign: 15.0,
      nakshatra: "Bharani",
      pada: 1,
      nakshatra_lord: "Venus",
    },
    rahu: {
      name: "Rahu",
      sign: "Leo",
      degree_in_sign: 10.0,
      nakshatra: "Magha",
      pada: 4,
      house: 5,
      longitude: 130.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Ketu",
      retrograde: true,
    },
    ketu: {
      name: "Ketu",
      sign: "Aquarius",
      degree_in_sign: 10.0,
      nakshatra: "Shatabhisha",
      pada: 2,
      house: 11,
      longitude: 310.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Rahu",
      retrograde: true,
    },
    planets: [],
    houses: [],
    vedic_aspects: [],
    dashas,
  };

  const out = buildFormattedChartExport(chart, {
    extendedDashas: {
      yogini: {
        system: "Yogini",
        mahadashas: [
          {
            lord: "Mangala",
            start: "1997-05-22 04:53:00",
            end: "2001-05-22 04:53:00",
            subs: [{ lord: "Pingala", start: "1997-05-22 04:53:00", end: "1998-05-22 04:53:00" }],
          },
          { lord: "Pingala", start: "2030-05-22 04:53:00", end: "2036-05-22 04:53:00" },
        ],
      },
      tribhagi_balanced: {
        system: "Tribhagi",
        current_md: {
          lord: "Ketu",
          start: "2033-09-22 04:53:00",
          end: "2040-09-22 04:53:00",
          subs: [{ lord: "Ketu", start: "2033-09-22 04:53:00", end: "2034-09-22 04:53:00" }],
        },
        mahadashas: [
          { lord: "Sun", start: "1997-05-22 04:53:00", end: "2005-05-22 04:53:00" },
          { lord: "Ketu", start: "2033-09-22 04:53:00", end: "2040-09-22 04:53:00" },
          { lord: "Moon", start: "2048-07-10 04:53:00", end: "2055-07-10 04:53:00" },
        ],
      },
      tribhagi_unbalanced: {
        system: "Tribhagi",
        mahadashas: [{ lord: "Sun", start: "2050-01-01 00:00:00", end: "2060-01-01 00:00:00" }],
      },
    },
  });

  // Vimshottari: all 3 mahadashas stay, each with its antardashas. The base
  // period keeps only lord, start and end.
  const vim = out.dashas.vimshottari as VimshottariData;
  assert.deepEqual(
    vim.mahadashas.map((m) => m.lord),
    ["Ketu", "Mercury", "Venus"]
  );
  assert.deepEqual(Object.keys(vim.mahadashas[0]).sort(), ["end", "lord", "start", "subs"]);
  assert.deepEqual(
    vim.mahadashas[1].subs?.map((s) => s.lord),
    ["Saturn", "Mercury", "Ketu"]
  );
  // Current-period pointers keep their summary and do not repeat subs.
  assert.equal(vim.current_md?.lord, "Mercury");
  assert.equal(vim.current_md?.subs, undefined);
  // The input chart is not mutated.
  assert.equal(dashas.mahadashas.length, 3);
  assert.equal(dashas.mahadashas[1].subs?.length, 3);
  assert.equal(dashas.mahadashas[1].subs?.[0].level, undefined);
  assert.equal(dashas.current_md?.subs?.length, 1);

  // Extended: every mahadasha is kept, with dates only and no subs.
  const extended = out.dashas.extended as {
    yogini: { mahadashas: Array<{ lord: string; subs?: unknown }> };
    tribhagi_balanced: {
      mahadashas: Array<{ lord: string; subs?: unknown }>;
      current_md?: { lord: string; subs?: unknown };
    };
    tribhagi_unbalanced: { mahadashas: Array<{ lord: string }> };
  };
  assert.deepEqual(
    extended.yogini.mahadashas.map((m) => m.lord),
    ["Mangala", "Pingala"]
  );
  assert.equal(extended.yogini.mahadashas[0].subs, undefined);
  assert.deepEqual(
    extended.tribhagi_balanced.mahadashas.map((m) => m.lord),
    ["Sun", "Ketu", "Moon"]
  );
  assert.equal(extended.tribhagi_balanced.current_md?.lord, "Ketu");
  assert.equal(extended.tribhagi_balanced.current_md?.subs, undefined);
  assert.equal(extended.tribhagi_unbalanced.mahadashas[0].lord, "Sun");
});

test("buildFormattedChartExport keeps deep dasha detail only for the running chain", () => {
  const chart: ChartData = {
    birth: {
      year: 1997,
      month: 5,
      day: 22,
      hour: 4,
      minute: 53,
      second: 0,
      latitude: 27.7,
      longitude: 83.48,
      timezone: "Asia/Kathmandu",
      place_name: "Palpa, Nepal",
      house_system: "WholeSign",
    },
    ayanamsa: { name: "jhora_lahiri", value: "23.72" },
    ascendant: {
      longitude: 15.0,
      sign: "Aries",
      degree_in_sign: 15.0,
      nakshatra: "Bharani",
      pada: 1,
      nakshatra_lord: "Venus",
    },
    rahu: {
      name: "Rahu",
      sign: "Leo",
      degree_in_sign: 10.0,
      nakshatra: "Magha",
      pada: 4,
      house: 5,
      longitude: 130.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Ketu",
      retrograde: true,
    },
    ketu: {
      name: "Ketu",
      sign: "Aquarius",
      degree_in_sign: 10.0,
      nakshatra: "Shatabhisha",
      pada: 2,
      house: 11,
      longitude: 310.0,
      latitude: 0,
      speed: -0.05,
      nakshatra_lord: "Rahu",
      retrograde: true,
    },
    planets: [],
    houses: [],
    vedic_aspects: [],
    dashas: {
      birth_nakshatra: "Shravana",
      birth_nakshatra_lord: "Moon",
      balance_lord: "Moon",
      balance_years: 9.3,
      mahadashas: [
        {
          lord: "Mercury",
          start: "2016-09-22 04:53:00",
          end: "2033-09-22 04:53:00",
          subs: [
            {
              lord: "Saturn",
              start: "2018-01-22 04:53:00",
              end: "2020-01-22 04:53:00",
              subs: [
                // Not the running AD: its PDs are dropped.
                { lord: "Sun", start: "2018-01-22 04:53:00", end: "2018-03-22 04:53:00" },
              ],
            },
            {
              lord: "Ketu",
              start: "2020-01-22 04:53:00",
              end: "2022-01-22 04:53:00",
              subs: [
                // Running AD: its PDs stay.
                { lord: "Venus", start: "2020-01-22 04:53:00", end: "2020-08-22 04:53:00" },
              ],
            },
          ],
        },
        {
          lord: "Venus",
          start: "2033-09-22 04:53:00",
          end: "2050-09-22 04:53:00",
          subs: [
            {
              lord: "Venus",
              start: "2033-09-22 04:53:00",
              end: "2035-01-22 04:53:00",
              subs: [
                { lord: "Moon", start: "2033-09-22 04:53:00", end: "2034-01-22 04:53:00" },
              ],
            },
          ],
        },
      ],
      current_md: {
        lord: "Mercury",
        start: "2016-09-22 04:53:00",
        end: "2033-09-22 04:53:00",
        subs: [{ lord: "Ketu", start: "2020-01-22 04:53:00", end: "2022-01-22 04:53:00" }],
      },
      current_ad: {
        lord: "Ketu",
        start: "2020-01-22 04:53:00",
        end: "2022-01-22 04:53:00",
        subs: [{ lord: "Venus", start: "2020-01-22 04:53:00", end: "2020-08-22 04:53:00" }],
      },
      current_pd: {
        lord: "Venus",
        start: "2020-01-22 04:53:00",
        end: "2020-08-22 04:53:00",
      },
    },
    vargas: undefined,
    panchanga: null,
  } as unknown as ChartData;

  const out = buildFormattedChartExport(chart);

  const vim = out.dashas.vimshottari as VimshottariData;
  assert.equal(vim.mahadashas.length, 2);
  // Every AD stays.
  assert.deepEqual(vim.mahadashas[0].subs?.map((s) => s.lord), ["Saturn", "Ketu"]);
  // PDs under a non-running AD are dropped.
  assert.equal(vim.mahadashas[0].subs?.[0].subs, undefined);
  // PDs under the running AD stay.
  assert.deepEqual(vim.mahadashas[0].subs?.[1].subs?.map((s) => s.lord), ["Venus"]);
  // PDs outside the running MD chain are dropped.
  assert.equal(vim.mahadashas[1].subs?.[0].subs, undefined);
  // Current pointers are kept but do not repeat the subs tree.
  assert.equal(vim.current_ad?.lord, "Ketu");
  assert.equal(vim.current_ad?.subs, undefined);

  // Null and empty top-level fields are dropped.
  assert.equal("panchanga" in out, false);
  assert.equal("vargas" in out, false);
});
