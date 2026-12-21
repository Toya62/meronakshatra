import assert from "node:assert/strict";
import test from "node:test";
import {
  validateBirthData,
  checkHistoricalTzWarning,
  formatProvenanceStamp,
  detectCalendarEdgeWarning,
} from "./birthValidation.ts";

test("validateBirthData accepts valid coordinates, IANA timezone, and confidence", () => {
  const res = validateBirthData({
    year: 1983,
    month: 2,
    day: 14,
    hour: 6,
    minute: 17,
    second: 0,
    latitude: -33.8688,
    longitude: 151.2093,
    timezone: "Australia/Sydney",
    ayanamsa: "jhora_lahiri",
    house_system: "WholeSign",
    birth_time_confidence: "exact",
  });
  assert.equal(res.success, true);
});

test("validateBirthData rejects out-of-range coordinates, invalid TZ, and invalid calendar date", () => {
  const badLat = validateBirthData({
    year: 1990,
    month: 5,
    day: 10,
    hour: 12,
    minute: 0,
    latitude: 95,
    longitude: 85,
    timezone: "Asia/Kathmandu",
  });
  assert.equal(badLat.success, false);

  const badTz = validateBirthData({
    year: 1990,
    month: 5,
    day: 10,
    hour: 12,
    minute: 0,
    latitude: 27.7,
    longitude: 85.3,
    timezone: "Mars/Olympus",
  });
  assert.equal(badTz.success, false);

  const badFeb29 = validateBirthData({
    year: 1983,
    month: 2,
    day: 29,
    hour: 6,
    minute: 17,
    latitude: 27.7,
    longitude: 85.3,
    timezone: "Asia/Kathmandu",
  });
  assert.equal(badFeb29.success, false);
});

test("checkHistoricalTzWarning flags pre-2000 Sydney DST and pre-1986 Kathmandu", () => {
  const sydney = checkHistoricalTzWarning(1983, 2, "Australia/Sydney", true);
  assert.equal(sydney.shouldVerify, true);

  const ktmOld = checkHistoricalTzWarning(1980, 5, "Asia/Kathmandu", false);
  assert.equal(ktmOld.shouldVerify, true);

  const ktmModern = checkHistoricalTzWarning(2005, 5, "Asia/Kathmandu", false);
  assert.equal(ktmModern.shouldVerify, false);
});

test("formatProvenanceStamp formats ayanamsa, house system, and Swiss Ephemeris", () => {
  assert.equal(
    formatProvenanceStamp("jhora_lahiri", "WholeSign"),
    "JHora Lahiri · Whole Sign · Swiss Ephemeris",
  );
  assert.equal(
    formatProvenanceStamp("lahiri", "Placidus"),
    "True Lahiri · Placidus · Swiss Ephemeris",
  );
});

test("detectCalendarEdgeWarning flags leap day, BS 31-32 days, and conversion failures", () => {
  assert.ok(
    detectCalendarEdgeWarning({
      calendarSystem: "gregorian",
      adYear: 1983,
      adMonth: 2,
      adDay: 29,
      bsYear: 2039,
      bsMonth: 11,
      bsDay: 17,
    }),
  );
  assert.ok(
    detectCalendarEdgeWarning({
      calendarSystem: "bikram",
      adYear: 2000,
      adMonth: 5,
      adDay: 14,
      bsYear: 2057,
      bsMonth: 2,
      bsDay: 32,
    }),
  );
  assert.equal(
    detectCalendarEdgeWarning({
      calendarSystem: "gregorian",
      adYear: 1983,
      adMonth: 2,
      adDay: 14,
      bsYear: 2039,
      bsMonth: 11,
      bsDay: 2,
    }),
    null,
  );
});
