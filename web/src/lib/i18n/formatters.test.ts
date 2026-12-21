import test from "node:test";
import assert from "node:assert";
import { toDevanagariDigits, formatNumber, formatDegree, formatDateByLang, formatNakshatra, formatSadeSatiPhase } from "./formatters.ts";
import { ne } from "./dictionaries/ne.ts";

test("converts arabic digits to devanagari", () => {
  assert.strictEqual(toDevanagariDigits("2026"), "२०२६");
  assert.strictEqual(toDevanagariDigits(1997), "१९९७");
  assert.strictEqual(toDevanagariDigits("0123456789"), "०१२३४५६७८९");
});

test("formats numbers by language", () => {
  assert.strictEqual(formatNumber(12.5, "ne"), "१२.५");
  assert.strictEqual(formatNumber(12.5, "en"), "12.5");
  assert.strictEqual(formatNumber(0, "ne"), "०");
  assert.strictEqual(formatNumber(100, "ne"), "१००");
});

test("formats degrees by language", () => {
  assert.strictEqual(formatDegree(24.385, "ne", 2), "२४.३९°");
  assert.strictEqual(formatDegree(24.385, "en", 2), "24.39°");
  assert.strictEqual(formatDegree(0, "ne", 1), "०.०°");
});

test("formats dates by language", () => {
  assert.strictEqual(formatDateByLang(2026, 11, 15, "ne"), "२०२६-११-१५");
  assert.strictEqual(formatDateByLang(2026, 11, 15, "en"), "2026-11-15");
  assert.strictEqual(formatDateByLang(1997, 4, 5, "ne"), "१९९७-०४-०५");
  assert.strictEqual(formatDateByLang(1997, 4, 5, "en"), "1997-04-05");
});

test("localizes backend nakshatra names with the active language list", () => {
  assert.strictEqual(formatNakshatra("Swati", ne.nakshatras.names, "ne"), ne.nakshatras.names[14]);
  assert.notStrictEqual(formatNakshatra("Swati", ne.nakshatras.names, "ne"), "Swati");
  assert.strictEqual(formatNakshatra("Swati", ne.nakshatras.names, "en"), "Swati");
  assert.strictEqual(formatNakshatra("Unknown", ne.nakshatras.names, "ne"), "Unknown");
});

test("localizes Sade Sati phase names", () => {
  const labels = { rising: ne.transits.phaseRising, peak: ne.transits.phasePeak, setting: ne.transits.phaseSetting };
  assert.strictEqual(formatSadeSatiPhase("Rising", labels), ne.transits.phaseRising);
  assert.strictEqual(formatSadeSatiPhase("Peak / Janma Shani (1st from Moon)", labels), ne.transits.phasePeak);
  assert.strictEqual(formatSadeSatiPhase("Setting (2nd from Moon)", labels), ne.transits.phaseSetting);
  assert.strictEqual(formatSadeSatiPhase("Unknown", labels), "Unknown");
  assert.strictEqual(formatSadeSatiPhase(null, labels), "");
});
