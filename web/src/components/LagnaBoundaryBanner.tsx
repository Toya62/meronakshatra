"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { BirthDataInput, ChartData } from "@/lib/types";
import {
  SIGN_PROFILES,
  detectLagnaBoundary,
  detectCuspBoundaries,
  shiftBirthMinutes,
} from "@/lib/lagnaBoundary";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  chartData: ChartData | null;
  birthData: BirthDataInput;
  onTestBirthTime: (data: BirthDataInput) => void;
  onEditBirth: () => void;
}

export const LagnaBoundaryBanner: React.FC<Props> = ({
  chartData,
  birthData,
  onTestBirthTime,
  onEditBirth,
}) => {
  const { t, lang, num, deg } = useLanguage();
  const isNe = lang === "ne";
  const signLabel = (s: string) => (t.zodiac.signs as Record<string, string>)[s] ?? s;
  const planetLabel = (p: string) =>
    p === "Lagna" ? (isNe ? "लग्न" : "Lagna") : (t.planets.names as Record<string, string>)[p] ?? p;
  const boundaryLabel = (kind: string) =>
    kind === "Sign" ? (isNe ? "राशि" : "Sign")
      : kind === "Nakshatra" ? (isNe ? "नक्षत्र" : "Nakshatra")
        : kind === "Navamsha" ? (isNe ? "नवांश" : "Navamsha")
          : kind;
  const [expanded, setExpanded] = useState(false);

  if (!chartData?.ascendant) return null;
  const timeUnknown = birthData.birth_time_known === false;
  const info = detectLagnaBoundary(
    chartData.ascendant.sign,
    chartData.ascendant.degree_in_sign,
  );
  const cuspAlerts = detectCuspBoundaries(chartData, 0.5);
  const confidence = timeUnknown ? "unknown" : (birthData.birth_time_confidence ?? "exact");
  const showConfidenceBanner = confidence !== "exact";

  if (!info && cuspAlerts.length === 0 && !showConfidenceBanner) return null;

  const curProfile = info ? SIGN_PROFILES[info.currentSign] : null;
  const adjProfile = info ? SIGN_PROFILES[info.adjacentSign] : null;
  const shiftLabel = info
    ? isNe
      ? `${info.shiftMinutes > 0 ? "+" : ""}${num(info.shiftMinutes)} मिनेट`
      : `${info.shiftMinutes > 0 ? "+" : ""}${num(info.shiftMinutes)} min`
    : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      {showConfidenceBanner && (
        <div
          className="card"
          role="status"
          aria-label={isNe ? "जन्म समय शुद्धता सूचना" : "Birth time confidence notice"}
          style={{
            padding: "var(--space-2-5) var(--space-4)",
            borderColor: confidence === "unknown" ? "rgba(217, 119, 6, 0.45)" : "var(--border-subtle)",
            borderLeft: `3px solid ${confidence === "unknown" ? "#d97706" : "var(--gold-primary)"}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "var(--space-2)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--type-small)" }}>
            <span className={`badge ${confidence === "unknown" ? "badge-amber" : "badge-gold"}`}>
              {confidence === "unknown"
                ? (isNe ? "समय अज्ञात" : "Time Unknown")
                : (isNe ? "अनुमानित समय" : "Approximate Time")}
            </span>
            <span style={{ color: "var(--text-high)" }}>
              {confidence === "unknown"
                ? (isNe
                    ? "जन्म समय अज्ञात छ: १२:०० बजे प्रयोग गरिएको छ। लग्न र भाव सर्न सक्छन्; चन्द्र राशि, नक्षत्र र दशा भरपर्दा छन्।"
                    : "Birth time is unknown: 12:00 noon was used. Lagna and house cusps may shift; Moon (Chandra Lagna), Nakshatra and Dasha stay reliable.")
                : (isNe
                    ? "अनुमानित जन्म समय: लग्न, नक्षत्र पाद र नवांश सीमा जाँच गर्नुहोस्।"
                    : "Approximate birth time: verify Lagna, Nakshatra pada, and Navamsha placements.")}
            </span>
          </div>
          <button type="button" onClick={onEditBirth} className="native-btn">
            {isNe ? "जन्म समय मिलाउनुहोस्" : "Adjust Birth Time"}
          </button>
        </div>
      )}

      {cuspAlerts.length > 0 && (
        <div
          className="card"
          role="status"
          aria-label={isNe ? "राशि सन्धि चेतावनी" : "Cusp boundary warning"}
          style={{
            padding: "var(--space-2-5) var(--space-4)",
            borderColor: "rgba(217, 119, 6, 0.4)",
            borderLeft: "3px solid #d97706",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "var(--space-2)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--type-small)", flexWrap: "wrap" }}>
            <span className="badge badge-amber">
              {isNe ? `सीमा नजिक (< ${num("0.5")}°)` : `Near boundary (< ${num("0.5")}°)`}
            </span>
            <span style={{ color: "var(--text-high)" }}>
              {isNe ? "२ मिनेटको जन्म समय फरकले यो स्थान सार्छ: " : "A 2-minute birth-time shift changes placement: "}
              {cuspAlerts.map((a, idx) => (
                <React.Fragment key={`${a.body}-${a.boundaryType}`}>
                  {idx > 0 ? (isNe ? " र " : ", ") : ""}
                  <strong>{planetLabel(a.body)}</strong> ({boundaryLabel(a.boundaryType)} · <span className="tabular-nums">{deg(a.distanceDeg)}</span>)
                </React.Fragment>
              ))}
            </span>
          </div>
        </div>
      )}

      {info && (
        <div
          className="card"
          role="region"
          aria-label={isNe ? "लग्न सीमा चेतावनी" : "Lagna boundary warning"}
          style={{
            padding: "var(--space-3) var(--space-4)",
            borderColor: "var(--gold-border)",
            borderLeft: "3px solid var(--gold-primary)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-3)",
          }}
        >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--type-small)" }}>
          <AlertTriangle size={15} color="var(--gold-vivid)" aria-hidden="true" />
          <span style={{ color: "var(--text-high)" }}>
            {isNe ? (
              <>
                <strong>सीमा नजिक:</strong> {signLabel(info.currentSign)} लग्न{" "}
                <span className="tabular-nums">{deg(info.degreeInSign)}</span> मा छ
                ({signLabel(info.adjacentSign)} बाट <span className="tabular-nums">{deg(info.distanceDeg)}</span> मात्र टाढा)।
              </>
            ) : (
              <>
                <strong>Boundary detected:</strong> {info.currentSign} Lagna at{" "}
                <span className="tabular-nums">{deg(info.degreeInSign)}</span> (only{" "}
                <span className="tabular-nums">{deg(info.distanceDeg)}</span> from {info.adjacentSign}).
              </>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="native-btn native-btn-accent"
          aria-expanded={expanded}
        >
          {expanded ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
          <span>
            {expanded
              ? isNe ? "जाँच बन्द गर्नुहोस्" : "Close Check"
              : isNe ? "दुई लग्न तुलना" : "Quick 2-Sign Check"}
          </span>
        </button>
      </div>

      {timeUnknown && (
        <p
          role="status"
          style={{
            margin: 0,
            fontSize: "var(--type-micro)",
            color: "var(--gold-bright)",
            lineHeight: 1.5,
          }}
        >
          {isNe
            ? "जन्म समय अज्ञात भएकाले १२:०० बजे प्रयोग गरिएको छ। लग्न र भाव सर्न सक्छन्: तलको तुलना हेर्नुहोस्।"
            : "Birth time is unknown, so 12:00 noon was used. The Lagna and houses may shift: compare the two signs below."}
        </p>
      )}

      {expanded && (
        <div
          style={{
            borderTop: "1px solid var(--border-subtle)",
            paddingTop: "var(--space-3)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-3)",
          }}
        >
          <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: 0 }}>
            {isNe
              ? "जन्म समयमा ४ देखि ८ मिनेटको फरकले लग्न र सबै १२ भाव सार्न सक्छ। कुन लग्नको स्वभाव तपाईंमा बढी मिल्छ, तुलना गर्नुहोस्:"
              : "A birth-time uncertainty of 4 to 8 minutes shifts your Ascendant and all 12 house cusps. Compare which Lagna profile matches your life pattern:"}
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "var(--space-3)",
            }}
          >
            <div className="card" style={{ padding: "var(--space-3)", borderColor: "var(--gold-border)" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-small)", color: "var(--gold-vivid)" }}>
                {isNe ? "हालको:" : "Current:"} {signLabel(info.currentSign)} {isNe ? "लग्न" : "Lagna"} ({planetLabel(curProfile?.lord || "")})
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-high)", marginTop: "4px" }}>
                {(isNe ? curProfile?.temperamentNe : curProfile?.temperament) || curProfile?.temperament}
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", marginTop: "4px" }}>
                {isNe ? "स्वाभाविक ध्यान:" : "Natural focus:"} {(isNe ? curProfile?.careerFocusNe : curProfile?.careerFocus) || curProfile?.careerFocus}
              </div>
            </div>

            <div className="card" style={{ padding: "var(--space-3)" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                {isNe ? "नजिकको:" : "Adjacent:"} {signLabel(info.adjacentSign)} {isNe ? "लग्न" : "Lagna"} ({planetLabel(adjProfile?.lord || "")})
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "4px" }}>
                {(isNe ? adjProfile?.temperamentNe : adjProfile?.temperament) || adjProfile?.temperament}
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", marginTop: "4px" }}>
                {isNe ? "स्वाभाविक ध्यान:" : "Natural focus:"} {(isNe ? adjProfile?.careerFocusNe : adjProfile?.careerFocus) || adjProfile?.careerFocus}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => onTestBirthTime(shiftBirthMinutes(birthData, info.shiftMinutes))}
              className="native-btn native-btn-accent"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>
                {isNe
                  ? `${signLabel(info.adjacentSign)} हेर्नुहोस् (${shiftLabel})`
                  : `Preview ${info.adjacentSign} (${shiftLabel})`}
              </span>
            </button>
            <button type="button" onClick={onEditBirth} className="native-btn">
              {isNe ? "जन्म समय आफैँ मिलाउनुहोस्" : "Adjust Birth Time Manually"}
            </button>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};
