"use client";

import React, { useMemo, useState } from "react";
import { ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { houseLabels } from "@/lib/houseLabels";
import { SIGN_LORDS, ZODIAC_ORDER } from "@/lib/beginnerGuide";

interface Props {
  chart: ChartData | null;
  selectedHouse: number | null;
  onSelectHouse?: (house: number | null) => void;
  aspectTargets?: number[];
  compact?: boolean;
}

type MatrixFilter = "all" | "occupied" | "aspected";

export const HouseMatrix: React.FC<Props> = ({
  chart,
  selectedHouse,
  onSelectHouse,
  aspectTargets = [],
  compact = false,
}) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const labels = houseLabels(isNe);
  const [filter, setFilter] = useState<MatrixFilter>("all");
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);

  const planetName = (name: string) =>
    isNe ? t.planets.names[name as keyof typeof t.planets.names] || name : name;
  const signName = (s: string) =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;

  const houseData = useMemo(() => {
    const ascIdx = chart ? ZODIAC_ORDER.indexOf(chart.ascendant.sign) : 0;
    const allPlanets = chart ? [...chart.planets, chart.rahu, chart.ketu].filter(Boolean) : [];
    const aspects = chart?.vedic_aspects || [];

    return Array.from({ length: 12 }, (_, idx) => {
      const h = idx + 1;
      const sign = chart ? ZODIAC_ORDER[(ascIdx + idx) % 12] : ZODIAC_ORDER[idx];
      const lord = SIGN_LORDS[sign];
      const lordPlanet = allPlanets.find(
        (p) => p.name === lord || (lord === "Rahu" && p.name.includes("Rahu")),
      );
      const planetsHere = allPlanets.filter((p) => p.house === h);
      const outAspects = Array.from(
        new Set(aspects.filter((a) => a.source_house === h).map((a) => a.target_house)),
      );
      const inAspects = Array.from(
        new Set(aspects.filter((a) => a.target_house === h && a.source_house !== h).map((a) => a.source_house)),
      );
      return {
        house: h,
        label: labels[idx],
        sign,
        lord,
        lordHouse: lordPlanet?.house ?? null,
        planets: planetsHere,
        outAspects,
        inAspects,
      };
    });
  }, [chart, labels]);

  const visibleHouses = useMemo(() => {
    if (!chart || filter === "all") return houseData;
    if (filter === "occupied") return houseData.filter((d) => d.planets.length > 0);
    return houseData.filter(
      (d) => aspectTargets.includes(d.house) || d.inAspects.length > 0,
    );
  }, [houseData, filter, chart, aspectTargets]);

  const inspectHouse = hoveredHouse ?? selectedHouse;
  const inspected = inspectHouse ? houseData[inspectHouse - 1] : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      {chart && !compact && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <span style={{ fontSize: "var(--type-micro)", fontWeight: 600, color: "var(--text-mid)" }}>
            {isNe ? "भाव म्याट्रिक्स (H1–H12)" : "House Matrix (H1–H12)"}
          </span>
          <div style={{ display: "flex", gap: "4px" }} role="group" aria-label="Filter houses">
            {(
              [
                { id: "all", en: "All (12)", ne: "सबै (१२)" },
                { id: "occupied", en: "Occupied", ne: "ग्रहयुक्त" },
                { id: "aspected", en: "Aspected", ne: "दृष्टियुक्त" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`chip${filter === f.id ? " active" : ""}`}
                style={{ fontSize: "11px", padding: "2px 8px", height: "auto" }}
                aria-pressed={filter === f.id}
              >
                {isNe ? f.ne : f.en}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className="hero-house-labels"
        aria-label={isNe ? "भाव अर्थहरू" : "House meanings"}
        style={{
          gridTemplateColumns: compact
            ? "repeat(auto-fill, minmax(105px, 1fr))"
            : "repeat(auto-fill, minmax(140px, 1fr))",
        }}
      >
        {visibleHouses.map((d) => {
          const isSelected = selectedHouse === d.house;
          const isAspected = aspectTargets.includes(d.house);
          return (
            <button
              key={d.house}
              type="button"
              onClick={() => onSelectHouse?.(isSelected ? null : d.house)}
              onMouseEnter={() => setHoveredHouse(d.house)}
              onMouseLeave={() => setHoveredHouse(null)}
              onFocus={() => setHoveredHouse(d.house)}
              onBlur={() => setHoveredHouse(null)}
              aria-pressed={isSelected}
              className="hero-house-label"
              style={{
                cursor: onSelectHouse ? "pointer" : "default",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "4px",
                borderColor: isSelected
                  ? "var(--gold-vivid)"
                  : isAspected
                    ? "rgba(56, 189, 248, 0.5)"
                    : undefined,
                background: isSelected
                  ? "var(--gold-dim)"
                  : isAspected
                    ? "rgba(56, 189, 248, 0.08)"
                    : undefined,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", minWidth: 0 }}>
                <b>H{num(d.house)}</b>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {d.label}
                </span>
              </span>
              {d.planets.length > 0 && (
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    padding: "1px 5px",
                    borderRadius: "999px",
                    background: "var(--gold-dim)",
                    color: "var(--gold-vivid)",
                    flexShrink: 0,
                  }}
                >
                  {num(d.planets.length)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {inspected && chart && (
        <div
          aria-live="polite"
          style={{
            fontSize: "var(--type-micro)",
            color: "var(--text-mid)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-sm)",
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--space-2)",
            alignItems: "center",
          }}
        >
          <strong style={{ color: "var(--gold-vivid)" }}>
            {isNe ? `भाव ${num(inspected.house)} (${inspected.label})` : `H${inspected.house} (${inspected.label})`}
          </strong>
          <span>·</span>
          <span>
            {signName(inspected.sign)} ({isNe ? "स्वामी" : "Lord"}: {planetName(inspected.lord)}
            {inspected.lordHouse ? ` → H${num(inspected.lordHouse)}` : ""})
          </span>
          <span>·</span>
          <span>
            {inspected.planets.length > 0
              ? inspected.planets.map((p) => planetName(p.name)).join(", ")
              : isNe
                ? "खाली"
                : "Empty"}
          </span>
          {inspected.outAspects.length > 0 && (
            <>
              <span>·</span>
              <span style={{ color: "var(--cyan-vivid)" }}>
                {isNe
                  ? `दृष्टि → ${inspected.outAspects.map((h) => `H${num(h)}`).join(", ")}`
                  : `Aspects → ${inspected.outAspects.map((h) => `H${h}`).join(", ")}`}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
