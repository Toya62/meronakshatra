import assert from "node:assert/strict";
import test from "node:test";
import { encodeChartHash, decodeChartHash } from "./chartShare.ts";

test("encodeChartHash and decodeChartHash roundtrip birth parameters", () => {
  const hash = encodeChartHash({
    year: 1983,
    month: 2,
    day: 14,
    hour: 6,
    minute: 17,
    second: 0,
    latitude: -33.8688,
    longitude: 151.2093,
    timezone: "Australia/Sydney",
    place_name: "Sydney, Australia",
    ayanamsa: "lahiri",
    house_system: "Placidus",
    birth_time_confidence: "approximate",
  });

  assert.ok(hash.startsWith("#chart="));
  const decoded = decodeChartHash(hash);
  assert.ok(decoded);
  assert.equal(decoded.year, 1983);
  assert.equal(decoded.month, 2);
  assert.equal(decoded.day, 14);
  assert.equal(decoded.hour, 6);
  assert.equal(decoded.minute, 17);
  assert.equal(decoded.latitude, -33.8688);
  assert.equal(decoded.longitude, 151.2093);
  assert.equal(decoded.timezone, "Australia/Sydney");
  assert.equal(decoded.place_name, "Sydney, Australia");
  assert.equal(decoded.ayanamsa, "lahiri");
  assert.equal(decoded.house_system, "Placidus");
  assert.equal(decoded.birth_time_confidence, "approximate");
});

test("decodeChartHash rejects malformed or invalid hashes", () => {
  assert.equal(decodeChartHash(""), null);
  assert.equal(decodeChartHash("#other=123"), null);
  assert.equal(decodeChartHash("#chart=y=1983&m=2&d=29&h=6&min=17&lat=27&lon=85&tz=Invalid/Zone"), null);
});
