import test from "node:test";
import assert from "node:assert/strict";
import { detectLagnaBoundary, detectCuspBoundaries, shiftBirthMinutes } from "./lagnaBoundary.ts";

test("detectLagnaBoundary flags early and late cusps within 2 degrees", () => {
  const early = detectLagnaBoundary("Aries", 1.15);
  assert.ok(early);
  assert.equal(early.adjacentSign, "Pisces");
  assert.equal(early.direction, "early");
  assert.equal(early.shiftMinutes, -8);

  const late = detectLagnaBoundary("Aries", 28.85);
  assert.ok(late);
  assert.equal(late.adjacentSign, "Taurus");
  assert.equal(late.direction, "late");
  assert.equal(late.shiftMinutes, 8);

  assert.equal(detectLagnaBoundary("Leo", 14.5), null);
});

test("shiftBirthMinutes handles hour and day rollovers", () => {
  const shifted = shiftBirthMinutes(
    {
      year: 1992,
      month: 7,
      day: 15,
      hour: 23,
      minute: 56,
      latitude: 27.7,
      longitude: 85.3,
      timezone: "Asia/Kathmandu",
    },
    8,
  );
  assert.equal(shifted.day, 16);
  assert.equal(shifted.hour, 0);
  assert.equal(shifted.minute, 4);
});

test("detectCuspBoundaries detects sign, nakshatra, and navamsha boundaries within 0.5 deg", () => {
  const alerts = detectCuspBoundaries({
    ascendant: {
      longitude: 29.75,
      sign: "Aries",
      degree_in_sign: 29.75,
      nakshatra: "Krittika",
      pada: 1,
      nakshatra_lord: "Sun",
    },
    planets: [
      {
        name: "Moon",
        longitude: 13.5, // 0.17 deg from 13.333° Nakshatra boundary
        latitude: 0,
        speed: 13,
        sign: "Aries",
        degree_in_sign: 13.5,
        nakshatra: "Bharani",
        pada: 1,
        nakshatra_lord: "Venus",
        house: 1,
        retrograde: false,
      },
      {
        name: "Sun",
        longitude: 10.1, // 0.1 deg from 10.0° Navamsha boundary
        latitude: 0,
        speed: 1,
        sign: "Aries",
        degree_in_sign: 10.1,
        nakshatra: "Ashwini",
        pada: 4,
        nakshatra_lord: "Ketu",
        house: 1,
        retrograde: false,
      },
      {
        name: "Mars",
        longitude: 15.2, // not near any boundary
        latitude: 0,
        speed: 0.5,
        sign: "Aries",
        degree_in_sign: 15.2,
        nakshatra: "Bharani",
        pada: 1,
        nakshatra_lord: "Venus",
        house: 1,
        retrograde: false,
      },
    ],
  });

  assert.equal(alerts.length, 3);
  assert.equal(alerts[0].body, "Lagna");
  assert.equal(alerts[0].boundaryType, "Sign");
  assert.equal(alerts[1].body, "Moon");
  assert.equal(alerts[1].boundaryType, "Nakshatra");
  assert.equal(alerts[2].body, "Sun");
  assert.equal(alerts[2].boundaryType, "Navamsha");
});
