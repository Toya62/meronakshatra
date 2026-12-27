import test from "node:test";
import assert from "node:assert/strict";
import { buildInsightAiContext, insightText } from "./chartInsight.ts";
import type { ChartInsight } from "./types.ts";

const insight: ChartInsight = {
  headline_en: "A Leo Lagna, Uttara Ashadha Moon: warm authority that grows steadier with time.",
  headline_ne: "सिंह लग्न, उत्तराषाढा चन्द्र: न्यानो अधिकार, जो समयसँगै अझ स्थिर हुन्छ।",
  hook_en: "You lead with generosity. You win through integrity. A yoga supports you.",
  hook_ne: "तपाईं उदारताका साथ नेतृत्व गर्नुहुन्छ। इमानदारीले जित्नुहुन्छ। योगले साथ दिन्छ।",
  chapter_en: "Your current chapter is Rahu Mahadasha with Moon Antardasha.",
  chapter_ne: "हालको अध्याय राहु महादशा र चन्द्र अन्तर्दशाको हो।",
  ask_en: "How do my Leo Lagna and Uttara Ashadha Moon shape the next year?",
  ask_ne: "मेरो सिंह लग्न र उत्तराषाढा चन्द्रले आउँदो वर्ष कसरी आकार दिन्छ?",
  lagna: "Leo",
  lagna_ne: "सिंह",
  lagna_lord: "Sun",
  moon_nakshatra: "Uttara Ashadha",
  moon_nakshatra_ne: "उत्तराषाढा",
  moon_pada: 2,
  moon_sign: "Capricorn",
  moon_sign_ne: "मकर",
  sun_sign: "Taurus",
  sun_sign_ne: "वृष",
  dasha: {
    mahadasha: "Rahu",
    mahadasha_ne: "राहु",
    antardasha: "Moon",
    antardasha_ne: "चन्द्र",
    md_end: "2029-01-04",
    ad_end: "2027-12-17",
  },
  signals: [
    {
      key: "lagna",
      label_en: "Lagna",
      label_ne: "लग्न",
      value_en: "Leo",
      value_ne: "सिंह",
      note_en: "Lagna lord Sun in the 10th house",
      note_ne: "लग्नेश सूर्य दशौँ भावमा",
    },
  ],
  signature_yoga: {
    name_en: "Maha Dhana Yoga",
    name_ne: "महा धन योग",
    note_en: "A classical signature of lasting wealth.",
    note_ne: "स्थिर समृद्धिको शास्त्रीय सङ्केत।",
  },
  basis_en: "Computed from the Swiss Ephemeris chart.",
  basis_ne: "स्विस एफिमरिस कुण्डलीबाट गणना गरिएको।",
};

test("insightText picks the requested language with English fallback", () => {
  assert.equal(insightText(insight, "headline", "ne"), insight.headline_ne);
  assert.equal(insightText({ ...insight, headline_ne: "" }, "headline", "ne"), insight.headline_en);
});

test("AI context carries all computed chart facts and dasha dates", () => {
  const ctx = buildInsightAiContext(insight, "en");
  assert.ok(ctx.includes(insight.headline_en));
  assert.ok(ctx.includes(insight.hook_en));
  assert.ok(ctx.includes("Leo"));
  assert.ok(ctx.includes("Uttara Ashadha, pada 2, Capricorn"));
  assert.ok(ctx.includes("Taurus"));
  assert.ok(ctx.includes("Rahu Mahadasha (ends 2029-01-04)"));
  assert.ok(ctx.includes("Moon Antardasha (ends 2027-12-17)"));
  assert.ok(ctx.includes("Maha Dhana Yoga"));
  assert.ok(ctx.includes("Lagna: Leo"));
  assert.ok(!ctx.includes(insight.hook_ne));
});

test("AI context in Nepali uses the Nepali fields and survives a null yoga", () => {
  const ctx = buildInsightAiContext({ ...insight, signature_yoga: null }, "ne");
  assert.ok(ctx.includes(insight.headline_ne));
  assert.ok(ctx.includes("सिंह"));
  assert.ok(ctx.includes("उत्तराषाढा, पद 2, मकर"));
  assert.ok(ctx.includes("राहु महादशा"));
  assert.ok(!ctx.includes("Signature yoga:"));
  assert.ok(!ctx.includes("Headline: " + insight.headline_en));
});
