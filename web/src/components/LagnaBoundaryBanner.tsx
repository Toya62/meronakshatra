"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Info, RotateCcw } from "lucide-react";
import { BirthDataInput, ChartData } from "@/lib/types";
import {
  SIGN_PROFILES,
  detectLagnaBoundary,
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
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const [expanded, setExpanded] = useState(false);

  if (!chartData?.ascendant) return null;
  const timeUnknown = birthData.birth_time_known === false;
  const info = detectLagnaBoundary(
    chartData.ascendant.sign,
    chartData.ascendant.degree_in_sign,
  );
  if (!info && !timeUnknown) return null;

  // Unknown birth time with no near-boundary Ascendant: a calm, single-line warning.
  if (!info) {
    return (
      <div
        className="card"
        role="status"
        style={{
          padding: "var(--space-3) var(--space-4)",
          borderColor: "var(--border-subtle)",
          borderLeft: "3px solid var(--gold-primary)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--type-small)" }}>
          <Info size={15} color="var(--gold-vivid)" aria-hidden="true" />
          <span style={{ color: "var(--text-high)" }}>
            {isNe
              ? "जन्म समय अज्ञात छ — १२:०० बजे प्रयोग गरिएको छ। लग्न र भाव सर्न सक्छन्; राशि, नक्षत्र र दशा भरपर्दा छन्।"
              : "Birth time is unknown — 12:00 noon was used. The Lagna and house positions may shift; Rashi, Nakshatra and Dasha stay reliable."}
          </span>
        </div>
        <button type="button" onClick={onEditBirth} className="native-btn">
          {isNe ? "जन्म समय मिलाउनुहोस्" : "Adjust Birth Time"}
        </button>
      </div>
    );
  }

  const curProfile = SIGN_PROFILES[info.currentSign];
  const adjProfile = SIGN_PROFILES[info.adjacentSign];
  const shiftLabel = info.shiftMinutes > 0 ? `+${info.shiftMinutes} min` : `${info.shiftMinutes} min`;

  return (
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
                <strong>सीमा नजिक:</strong> {info.currentSign} लग्न{" "}
                <span className="tabular-nums">{info.degreeInSign.toFixed(2)}°</span> मा छ
                ({info.adjacentSign} बाट <span className="tabular-nums">{info.distanceDeg}°</span> मात्र टाढा)।
              </>
            ) : (
              <>
                <strong>Boundary Detected:</strong> {info.currentSign} Ascendant at{" "}
                <span className="tabular-nums">{info.degreeInSign.toFixed(2)}°</span> (only{" "}
                <span className="tabular-nums">{info.distanceDeg}°</span> from {info.adjacentSign}).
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
            ? "जन्म समय अज्ञात भएकाले १२:०० बजे प्रयोग गरिएको छ। लग्न र भाव सर्न सक्छन् — तलको तुलना हेर्नुहोस्।"
            : "Birth time is unknown, so 12:00 noon was used. The Lagna and houses may shift — compare the two signs below."}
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
                {isNe ? "हालको:" : "Current:"} {info.currentSign} {isNe ? "लग्न" : "Lagna"} ({curProfile?.lord})
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-high)", marginTop: "4px" }}>
                {curProfile?.temperament}
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", marginTop: "4px" }}>
                {isNe ? "स्वाभाविक ध्यान:" : "Natural focus:"} {curProfile?.careerFocus}
              </div>
            </div>

            <div className="card" style={{ padding: "var(--space-3)" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                {isNe ? "नजिकको:" : "Adjacent:"} {info.adjacentSign} {isNe ? "लग्न" : "Lagna"} ({adjProfile?.lord})
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "4px" }}>
                {adjProfile?.temperament}
              </div>
              <div style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", marginTop: "4px" }}>
                {isNe ? "स्वाभाविक ध्यान:" : "Natural focus:"} {adjProfile?.careerFocus}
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
                  ? `${info.adjacentSign} हेर्नुहोस् (${shiftLabel})`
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
  );
};
