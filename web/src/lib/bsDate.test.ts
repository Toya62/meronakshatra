import assert from "node:assert/strict";
import {
  adToBs,
  adYearToBsYear,
  formatBsDate,
  isoToBs,
  parseIsoDate,
} from "./bsDate.ts";

// Anchor: BS 2000-01-01 = 1943-04-14 AD.
assert.deepEqual(adToBs(1943, 4, 14), {
  year: 2000,
  month: 1,
  day: 1,
  monthNameEn: "Baishakh",
  monthNameNe: "वैशाख",
});

// 2026-12-21 AD = 2083 Poush 6 BS.
const now = adToBs(2026, 12, 21);
assert.equal(now?.year, 2083);
assert.equal(now?.month, 9);
assert.equal(now?.day, 6);
assert.equal(formatBsDate(now!, "ne"), "२०८३ पुस ०६");

// BS new year 2083 starts on 2026-04-14 AD.
const newYear = adToBs(2026, 4, 14);
assert.equal(newYear?.year, 2083);
assert.equal(newYear?.month, 1);
assert.equal(newYear?.day, 1);

// Last supported day is inside the table; the day after falls outside.
assert.ok(adToBs(2044, 4, 12));
assert.equal(adToBs(2044, 4, 13), null);
assert.equal(adToBs(1900, 1, 1), null);
assert.equal(adToBs(1943, 4, 13), null);

// Invalid AD dates are refused.
assert.equal(parseIsoDate("2026-02-30"), null);
assert.equal(isoToBs("not-a-date"), null);

// A year maps to the BS year that holds most of it.
assert.equal(adYearToBsYear(2026), 2083);
assert.equal(adYearToBsYear(1995), 2052);

console.log("bsDate tests passed");
