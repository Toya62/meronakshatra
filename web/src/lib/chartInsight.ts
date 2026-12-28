import type { ChartInsight } from "./types";

/** Pick the active language variant of an insight field. */
export function insightText(insight: ChartInsight, field: "headline" | "hook" | "chapter" | "ask" | "basis", lang: "en" | "ne"): string {
  const key = `${field}_${lang}` as const;
  return insight[key] || insight[`${field}_en`];
}

/**
 * Plain-text ground truth handed to the AI consultation when the reader asks
 * about the opening reading. Only values computed by the insight endpoint are
 * included, so the answer stays tied to the real chart and dasha dates.
 */
export function buildInsightAiContext(insight: ChartInsight, lang: "en" | "ne"): string {
  const isNe = lang === "ne";
  const lines: string[] = [
    "CHART OPENING READING (computed from the natal chart by the app engine):",
    `Headline: ${insightText(insight, "headline", lang)}`,
    `Short reading: ${insightText(insight, "hook", lang)}`,
    `Current chapter: ${insightText(insight, "chapter", lang)}`,
    `Lagna: ${isNe ? insight.lagna_ne : insight.lagna} (lord ${insight.lagna_lord})`,
    `Moon: ${isNe ? insight.moon_nakshatra_ne : insight.moon_nakshatra}, ${isNe ? "पद" : "pada"} ${insight.moon_pada}, ${isNe ? insight.moon_sign_ne : insight.moon_sign}`,
    `Sun: ${isNe ? insight.sun_sign_ne : insight.sun_sign}`,
    `Dasha: ${isNe ? insight.dasha.mahadasha_ne : insight.dasha.mahadasha} Mahadasha (ends ${insight.dasha.md_end || "not available"}), ${isNe ? insight.dasha.antardasha_ne : insight.dasha.antardasha} Antardasha (ends ${insight.dasha.ad_end || "not available"})`,
  ];
  const signals = insight.signals
    .map(
      (s) =>
        `${isNe ? s.label_ne : s.label_en}: ${isNe ? s.value_ne : s.value_en} (${isNe ? s.note_ne : s.note_en})`,
    )
    .join("; ");
  if (signals) lines.push(`Signals: ${signals}`);
  if (insight.signature_yoga) {
    lines.push(
      `Signature yoga: ${isNe ? insight.signature_yoga.name_ne : insight.signature_yoga.name_en}. ${isNe ? insight.signature_yoga.note_ne : insight.signature_yoga.note_en}`,
    );
  }
  lines.push("Use these computed facts as ground truth. Cite classical verses from the library for each interpretation.");
  return lines.join("\n");
}
