import assert from "node:assert/strict";
import test from "node:test";
import {
  CHART_CACHE_VERSION,
  hasCompleteDashaTree,
  isCachedChartFresh,
} from "./chartData.ts";
import type { ChartData } from "./types.ts";

function chartWithDasha(shape: "complete" | "no-ad-subs" | "none"): ChartData {
  const base = {
    planets: [{ name: "Moon" }],
  } as unknown as ChartData;
  if (shape === "none") return base;
  return {
    ...base,
    dashas: {
      birth_nakshatra: "Ashwini",
      birth_nakshatra_lord: "Ketu",
      balance_lord: "Ketu",
      balance_years: 1,
      mahadashas: [
        {
          lord: "Ketu",
          start: "2000-01-01",
          end: "2007-01-01",
          subs: [
            {
              lord: "Ketu",
              start: "2000-01-01",
              end: "2000-05-01",
              subs:
                shape === "complete"
                  ? [{ lord: "Ketu", start: "2000-01-01", end: "2000-01-20" }]
                  : undefined,
            },
          ],
        },
      ],
    },
  };
}

test("hasCompleteDashaTree rejects charts without expandable antardashas", () => {
  assert.equal(hasCompleteDashaTree(chartWithDasha("complete")), true);
  assert.equal(hasCompleteDashaTree(chartWithDasha("no-ad-subs")), false);
  assert.equal(hasCompleteDashaTree(chartWithDasha("none")), false);
  assert.equal(hasCompleteDashaTree(null), false);
});

test("isCachedChartFresh requires current cache version and complete dasha tree", () => {
  const complete = chartWithDasha("complete");
  assert.equal(isCachedChartFresh(complete, String(CHART_CACHE_VERSION)), true);
  assert.equal(isCachedChartFresh(complete, "1"), false);
  assert.equal(isCachedChartFresh(complete, null), false);
  assert.equal(
    isCachedChartFresh(chartWithDasha("no-ad-subs"), String(CHART_CACHE_VERSION)),
    false
  );
});
