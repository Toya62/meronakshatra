"use client";

import React, { useState, useMemo, forwardRef, useId } from "react";
import { ChartData } from "@/lib/types";
import { getVargaAscendant, getVargaMoon } from "@/lib/varga";
import { useLanguage } from "@/context/LanguageContext";
import { formatNakshatra } from "@/lib/i18n/formatters";
import { getGrahaDignity, type DignityInfo } from "@/lib/chart/dignity";
import {
  estimateNorthIndianTokenWidth,
  getNorthIndianTokenLayout,
} from "@/lib/chart/layout";

interface Props {
  chart: ChartData;
  varga?: string;
  size?: number;
  /** Beginner exploration: house the reader tapped, if any. */
  selectedHouse?: number | null;
  onSelectHouse?: (house: number | null) => void;
  /** Houses aspected by grahas in the selected house (drawn + tinted). */
  aspectTargets?: number[];
  /** House where the selected house's lord sits. */
  rulerHouse?: number | null;
  /** Planet the reader tapped, if any. */
  selectedPlanet?: string | null;
  onSelectPlanet?: (planet: string | null) => void;
  /** Show the symbol legend inside the chart footer. */
  showLegend?: boolean;
}

interface GrahaStyle {
  abbr: string;
  name: string;
  color: string;
  bg: string;
  border: string;
}

const GRAHA_STYLES: Record<string, GrahaStyle> = {
  Asc: { abbr: "ASC", name: "Ascendant", color: "var(--graha-asc, #fde047)", bg: "rgba(253, 224, 71, 0.18)", border: "rgba(253, 224, 71, 0.55)" },
  Su:  { abbr: "Su",  name: "Sun",       color: "var(--graha-sun, #f59e0b)", bg: "rgba(245, 158, 11, 0.16)", border: "rgba(245, 158, 11, 0.45)" },
  Mo:  { abbr: "Mo",  name: "Moon",      color: "var(--graha-moon, #e2e8f0)", bg: "rgba(148, 163, 184, 0.16)", border: "rgba(148, 163, 184, 0.45)" },
  Ma:  { abbr: "Ma",  name: "Mars",      color: "var(--graha-mars, #f87171)", bg: "rgba(248, 113, 113, 0.16)", border: "rgba(248, 113, 113, 0.45)" },
  Me:  { abbr: "Me",  name: "Mercury",   color: "var(--graha-mercury, #34d399)", bg: "rgba(52, 211, 153, 0.16)", border: "rgba(52, 211, 153, 0.45)" },
  Ju:  { abbr: "Ju",  name: "Jupiter",   color: "var(--graha-jupiter, #fbbf24)", bg: "rgba(251, 191, 36, 0.16)", border: "rgba(251, 191, 36, 0.45)" },
  Ve:  { abbr: "Ve",  name: "Venus",     color: "var(--graha-venus, #f472b6)", bg: "rgba(244, 114, 182, 0.16)", border: "rgba(244, 114, 182, 0.45)" },
  Sa:  { abbr: "Sa",  name: "Saturn",    color: "var(--graha-saturn, #93c5fd)", bg: "rgba(147, 197, 253, 0.16)", border: "rgba(147, 197, 253, 0.45)" },
  Ra:  { abbr: "Ra",  name: "Rahu",      color: "var(--graha-rahu, #c084fc)", bg: "rgba(192, 132, 252, 0.16)", border: "rgba(192, 132, 252, 0.45)" },
  Ke:  { abbr: "Ke",  name: "Ketu",      color: "var(--graha-ketu, #cbd5e1)", bg: "rgba(203, 213, 225, 0.16)", border: "rgba(203, 213, 225, 0.45)" },
};

const SIGN_NAMES_TO_NUM: Record<string, number> = {
  Aries: 1, Taurus: 2, Gemini: 3, Cancer: 4, Leo: 5, Virgo: 6,
  Libra: 7, Scorpio: 8, Sagittarius: 9, Capricorn: 10, Aquarius: 11, Pisces: 12,
};

const ZODIAC_METADATA: Record<number, { english: string; sanskrit: string; lord: string; element: string }> = {
  1:  { english: "Aries",       sanskrit: "Mesha",       lord: "Mars",    element: "Fire"  },
  2:  { english: "Taurus",      sanskrit: "Vrishabha",   lord: "Venus",   element: "Earth" },
  3:  { english: "Gemini",      sanskrit: "Mithuna",     lord: "Mercury", element: "Air"   },
  4:  { english: "Cancer",      sanskrit: "Karka",       lord: "Moon",    element: "Water" },
  5:  { english: "Leo",         sanskrit: "Simha",       lord: "Sun",     element: "Fire"  },
  6:  { english: "Virgo",       sanskrit: "Kanya",       lord: "Mercury", element: "Earth" },
  7:  { english: "Libra",       sanskrit: "Tula",        lord: "Venus",   element: "Air"   },
  8:  { english: "Scorpio",     sanskrit: "Vrishchika",  lord: "Mars",    element: "Water" },
  9:  { english: "Sagittarius", sanskrit: "Dhanu",       lord: "Jupiter", element: "Fire"  },
  10: { english: "Capricorn",   sanskrit: "Makara",      lord: "Saturn",  element: "Earth" },
  11: { english: "Aquarius",    sanskrit: "Kumbha",      lord: "Saturn",  element: "Air"   },
  12: { english: "Pisces",      sanskrit: "Meena",       lord: "Jupiter", element: "Water" },
};

const BHAVA_METADATA: Record<number, { title: string; sanskrit: string; classification: string; significations: string }> = {
  1:  { title: "1st House", sanskrit: "Tanu Bhava",    classification: "Kendra & Trikona (Dharma)", significations: "Self, physical vitality, constitution & character" },
  2:  { title: "2nd House", sanskrit: "Dhana Bhava",   classification: "Dhana & Panaphara (Artha) · Maraka (care and continuity)", significations: "Wealth, family heritage, speech & resources" },
  3:  { title: "3rd House", sanskrit: "Sahaja Bhava",  classification: "Upachaya & Apoklima (Kama)", significations: "Courage, initiative, siblings & willpower" },
  4:  { title: "4th House", sanskrit: "Sukha Bhava",   classification: "Kendra (Moksha)", significations: "Mother, peace of mind, home, land & heart" },
  5:  { title: "5th House", sanskrit: "Putra Bhava",   classification: "Trikona (Dharma)", significations: "Intellect, Purva Punya & creativity" },
  6:  { title: "6th House", sanskrit: "Ari/Roga Bhava", classification: "Dusthana & Upachaya (Artha)", significations: "Service, debt, competitors & health resilience" },
  7:  { title: "7th House", sanskrit: "Kalatra Bhava", classification: "Kendra & Kalatra (Kama) · Maraka (care and continuity)", significations: "Spouse, partnership, contracts & public dealings" },
  8:  { title: "8th House", sanskrit: "Randhra Bhava", classification: "Dusthana (Moksha)", significations: "Transformation, shared resources, research & sudden change" },
  9:  { title: "9th House", sanskrit: "Dharma Bhava",  classification: "Trikona (Dharma)", significations: "Destiny, higher philosophy, guru, father & guidance from teachers and elders" },
  10: { title: "10th House", sanskrit: "Karma Bhava",  classification: "Kendra & Upachaya (Artha)", significations: "Career, public stature, authority & life work" },
  11: { title: "11th House", sanskrit: "Labha Bhava",  classification: "Upachaya (Kama)", significations: "Gains, fulfillment of hopes, elder peers & networks" },
  12: { title: "12th House", sanskrit: "Vyaya Bhava",  classification: "Dusthana (Moksha)", significations: "Moksha, foreign lands, sleep, solitude & release and rest" },
};

interface PlanetBadgeData {
  key: string;
  label: string;
  name: string;
  isAsc?: boolean;
  isRetro?: boolean;
  degree?: string;
  nakshatra?: string;
  dignity: DignityInfo;
}

export const NorthIndianChart = forwardRef<SVGSVGElement, Props>(
  ({ chart, varga = "D1", size = 520, selectedHouse = null, onSelectHouse, aspectTargets = [], rulerHouse = null, selectedPlanet = null, onSelectPlanet, showLegend = true }, ref) => {
  const { t, lang, num } = useLanguage();
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);
  // Unique gradient/marker ids per chart instance: two charts on the same
  // page must not share document-global <defs> ids.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const interactive = Boolean(onSelectHouse || onSelectPlanet);

  const w = 520;
  const h = 520;
  const cx = 260;
  const cy = 260;

  const vKey = varga.toUpperCase();
  const vData = chart.vargas && chart.vargas[vKey];
  const ascSignName = (vData && vKey !== "D1")
    ? (vData["Ascendant"] || chart.ascendant.sign)
    : chart.ascendant.sign;
  const ascSignNum = SIGN_NAMES_TO_NUM[ascSignName] || 1;

  // Map each house (1 to 12) to sign and formatted planet badges
  const houseData = useMemo(() => {
    const signPlanets: Record<string, PlanetBadgeData[]> = {
      Aries: [], Taurus: [], Gemini: [], Cancer: [], Leo: [], Virgo: [],
      Libra: [], Scorpio: [], Sagittarius: [], Capricorn: [], Aquarius: [], Pisces: [],
    };

    if (vData && vKey !== "D1") {
      const allPlanets = [...chart.planets, chart.rahu, chart.ketu];
      for (const p of allPlanets) {
        let vName = p.name;
        let abbr = p.name.slice(0, 2);
        if (p.name.includes("Rahu") || p.name.includes("North")) { vName = "North Node"; abbr = "Ra"; }
        else if (p.name.includes("Ketu") || p.name.includes("South")) { vName = "South Node"; abbr = "Ke"; }
        else if (p.name === "Mercury") abbr = "Me";
        else if (p.name === "Jupiter") abbr = "Ju";
        else if (p.name === "Venus") abbr = "Ve";
        else if (p.name === "Saturn") abbr = "Sa";
        else if (p.name === "Sun") abbr = "Su";
        else if (p.name === "Moon") abbr = "Mo";
        else if (p.name === "Mars") abbr = "Ma";

        const pSign = vData[vName] || p.sign;
        const signNumLocal = SIGN_NAMES_TO_NUM[pSign] || 1;
        const isNode = abbr === "Ra" || abbr === "Ke";
        if (signPlanets[pSign]) {
          signPlanets[pSign].push({
            key: abbr,
            label: abbr,
            name: p.name,
            isRetro: !isNode && p.retrograde,
            degree: `${p.degree_in_sign.toFixed(1)}°`,
            nakshatra: p.nakshatra,
            dignity: getGrahaDignity(p.name, signNumLocal),
          });
        }
      }
    } else {
      const allPlanets = [...chart.planets, chart.rahu, chart.ketu];
      for (const p of allPlanets) {
        let abbr = p.name.slice(0, 2);
        if (p.name.includes("Rahu") || p.name.includes("North")) abbr = "Ra";
        else if (p.name.includes("Ketu") || p.name.includes("South")) abbr = "Ke";
        else if (p.name === "Mercury") abbr = "Me";
        else if (p.name === "Jupiter") abbr = "Ju";
        else if (p.name === "Venus") abbr = "Ve";
        else if (p.name === "Saturn") abbr = "Sa";
        else if (p.name === "Sun") abbr = "Su";
        else if (p.name === "Moon") abbr = "Mo";
        else if (p.name === "Mars") abbr = "Ma";

        const signNumLocal = SIGN_NAMES_TO_NUM[p.sign] || 1;
        const isNode = abbr === "Ra" || abbr === "Ke";
        if (signPlanets[p.sign]) {
          signPlanets[p.sign].push({
            key: abbr,
            label: abbr,
            name: p.name,
            isRetro: !isNode && p.retrograde,
            degree: `${p.degree_in_sign.toFixed(1)}°`,
            nakshatra: p.nakshatra,
            dignity: getGrahaDignity(p.name, signNumLocal),
          });
        }
      }
    }

    const houses = [];
    for (let houseNum = 1; houseNum <= 12; houseNum++) {
      const signNum = ((ascSignNum - 1 + (houseNum - 1)) % 12) + 1;
      const meta = ZODIAC_METADATA[signNum];
      houses.push({
        houseNum,
        signNum,
        signName: meta.english,
        signSanskrit: meta.sanskrit,
        lord: meta.lord,
        element: meta.element,
        planets: signPlanets[meta.english] || [],
      });
    }
    return houses;
  }, [chart, varga, ascSignName, ascSignNum, vData, vKey]);

  // Chamber geometry: true triangle centroids (1/3 from flat edge) & symmetrical inner-corner sign anchors
  const chambers = [
    // House 1 (Top diamond: Kendra & Trikona)
    {
      house: 1,
      polygon: `${cx},0 130,130 ${cx},${cy} 390,130`,
      contentPos: { x: cx, y: 128 },
      signPos: { x: cx, y: 234 },
      type: "kendra-trikona" as const,
    },
    // House 2 (Top-left triangle)
    {
      house: 2,
      polygon: `0,0 ${cx},0 130,130`,
      contentPos: { x: 130, y: 45 },
      signPos: { x: 130, y: 108 },
      type: "regular" as const,
    },
    // House 3 (Left-upper triangle: Upachaya)
    {
      house: 3,
      polygon: `0,0 0,${cy} 130,130`,
      contentPos: { x: 52, y: 130 },
      signPos: { x: 108, y: 130 },
      type: "upachaya" as const,
    },
    // House 4 (Left diamond: Kendra)
    {
      house: 4,
      polygon: `0,${cy} 130,130 ${cx},${cy} 130,390`,
      contentPos: { x: 125, y: 260 },
      signPos: { x: 234, y: 264 },
      type: "kendra" as const,
    },
    // House 5 (Left-lower triangle: Trikona)
    {
      house: 5,
      polygon: `0,${cy} 0,${h} 130,390`,
      contentPos: { x: 52, y: 390 },
      signPos: { x: 108, y: 390 },
      type: "trikona" as const,
    },
    // House 6 (Bottom-left triangle: Dusthana)
    {
      house: 6,
      polygon: `0,${h} ${cx},${h} 130,390`,
      contentPos: { x: 130, y: 475 },
      signPos: { x: 130, y: 412 },
      type: "dusthana" as const,
    },
    // House 7 (Bottom diamond: Kendra)
    {
      house: 7,
      polygon: `${cx},${h} 130,390 ${cx},${cy} 390,390`,
      contentPos: { x: cx, y: 392 },
      signPos: { x: cx, y: 294 },
      type: "kendra" as const,
    },
    // House 8 (Bottom-right triangle: Dusthana)
    {
      house: 8,
      polygon: `${cx},${h} ${w},${h} 390,390`,
      contentPos: { x: 390, y: 475 },
      signPos: { x: 390, y: 412 },
      type: "dusthana" as const,
    },
    // House 9 (Right-lower triangle: Trikona)
    {
      house: 9,
      polygon: `${w},${cy} ${w},${h} 390,390`,
      contentPos: { x: 468, y: 390 },
      signPos: { x: 412, y: 390 },
      type: "trikona" as const,
    },
    // House 10 (Right diamond: Kendra)
    {
      house: 10,
      polygon: `${w},${cy} 390,130 ${cx},${cy} 390,390`,
      contentPos: { x: 395, y: 260 },
      signPos: { x: 286, y: 264 },
      type: "kendra" as const,
    },
    // House 11 (Right-upper triangle: Upachaya)
    {
      house: 11,
      polygon: `${w},${cy} ${w},0 390,130`,
      contentPos: { x: 468, y: 130 },
      signPos: { x: 412, y: 130 },
      type: "upachaya" as const,
    },
    // House 12 (Top-right triangle: Dusthana)
    {
      house: 12,
      polygon: `260,0 ${w},0 390,130`,
      contentPos: { x: 390, y: 45 },
      signPos: { x: 390, y: 108 },
      type: "dusthana" as const,
    },
  ];

  const handleHouseTap = (house: number) => {
    if (onSelectHouse) {
      onSelectHouse(selectedHouse === house ? null : house);
    } else {
      setHoveredHouse((prev) => (prev === house ? null : house));
    }
  };

  // Keep the tapped house in the footer strip after the pointer leaves, so
  // the strip and the inspector panel always describe the same house.
  const displayHouse = hoveredHouse ?? selectedHouse;
  const activeHouseData = displayHouse ? houseData[displayHouse - 1] : null;
  const activeBhavaMeta = displayHouse ? BHAVA_METADATA[displayHouse] : null;

  // Footer strip values follow the selected divisional, like the wheel.
  const vargaAsc = useMemo(() => getVargaAscendant(chart, varga), [chart, varga]);
  const vargaMoon = useMemo(() => getVargaMoon(chart, varga), [chart, varga]);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
      {/* SVG Container */}
      <svg
        ref={ref}
        className="north-indian-svg"
        width="100%"
        height="100%"
        viewBox={`0 0 ${w} ${h}`}
        role={interactive ? "group" : "img"}
        aria-label={lang === "ne" ? `उत्तर भारतीय ${varga} कुण्डली चार्ट` : `North Indian ${varga} Kundali chart`}
        style={{
          width: "100%",
          maxWidth: `${size}px`,
          aspectRatio: "1 / 1",
          height: "auto",
          filter: "var(--chart-drop-shadow)",
          borderRadius: "var(--radius-sm)",
          background: "var(--chart-bg)",
          border: "1px solid var(--chart-border)",
          userSelect: "none",
          touchAction: "manipulation",
        }}
      >
        <defs>
          {/* Kendra Auspicious Radial Warmth */}
          <radialGradient id={`${uid}-kendraGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--chart-kendra, rgba(223, 177, 91, 0.15))" />
            <stop offset="70%" stopColor="transparent" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>

          {/* Trikona Grace Indigo/Cyan Tint */}
          <radialGradient id={`${uid}-trikonaGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--chart-trikona, rgba(56, 189, 248, 0.12))" />
            <stop offset="70%" stopColor="transparent" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>

          {/* Hover highlight illumination */}
          <radialGradient id={`${uid}-hoverGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--chart-hover, rgba(252, 237, 190, 0.22))" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>

          {/* Aspect line arrowhead */}
          <marker
            id={`${uid}-aspectArrow`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--gold-vivid)" />
          </marker>
        </defs>

        {/* Double Engraved Frame */}
        <rect x="1" y="1" width={w - 2} height={h - 2} rx="6" fill="none" stroke="var(--gold-border)" strokeWidth="1.5" />
        <rect x="7" y="7" width={w - 14} height={h - 14} rx="4" fill="none" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="5 4" />

        {/* 4 Corner Rosette Accents */}
        {[[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]].map(([rx, ry], idx) => (
          <g key={idx} transform={`translate(${rx}, ${ry})`}>
            <circle r="3.5" fill="var(--gold-vivid)" />
            <circle r="1.5" fill="var(--bg-void)" />
          </g>
        ))}

        {/* 1. Chamber Background Highlights & Hover Targets */}
        {chambers.map((ch) => {
          const isHovered = hoveredHouse === ch.house;
          const isSelected = selectedHouse === ch.house;
          const isAspectTarget = aspectTargets.includes(ch.house);
          const isRulerHouse = rulerHouse === ch.house && !isSelected;
          let chamberFill = "transparent";
          if (isSelected) chamberFill = "var(--chart-selected-fill, rgba(216, 178, 110, 0.28))";
          else if (isAspectTarget) chamberFill = "var(--chart-aspect-fill, rgba(56, 189, 248, 0.16))";
          else if (isHovered) chamberFill = `url(#${uid}-hoverGlow)`;
          else if (ch.type === "kendra-trikona" || ch.type === "kendra") chamberFill = `url(#${uid}-kendraGlow)`;
          else if (ch.type === "trikona") chamberFill = `url(#${uid}-trikonaGlow)`;
          else if (ch.type === "dusthana") chamberFill = "var(--bg-subtle)";

          return (
            <polygon
              key={`bg-${ch.house}`}
              className="chamber-polygon"
              points={ch.polygon}
              fill={chamberFill}
              stroke={
                isSelected
                  ? "var(--gold-bright)"
                  : isAspectTarget
                    ? "var(--cyan-vivid)"
                    : isRulerHouse
                      ? "var(--gold-vivid)"
                      : isHovered
                        ? "var(--gold-vivid)"
                        : "none"
              }
              strokeWidth={isSelected ? "3" : isAspectTarget || isRulerHouse || isHovered ? "2" : "0"}
              strokeDasharray={isAspectTarget || isRulerHouse ? "6 4" : undefined}
              onMouseEnter={() => setHoveredHouse(ch.house)}
              onMouseLeave={() => setHoveredHouse(null)}
              onClick={onSelectHouse ? () => handleHouseTap(ch.house) : undefined}
              style={{ cursor: onSelectHouse ? "pointer" : "default", transition: "fill 0.2s ease, stroke 0.2s ease, stroke-width 0.2s ease" }}
              pointerEvents="all"
            />
          );
        })}

        {/* 2. Structural Kundali Lines (Background Grid: Never Slices Across Planets) */}
        {/* Two Main Cross Diagonals */}
        <line x1="0" y1="0" x2={w} y2={h} stroke="var(--gold-border)" strokeWidth="1.6" pointerEvents="none" />
        <line x1="0" y1={h} x2={w} y2="0" stroke="var(--gold-border)" strokeWidth="1.6" pointerEvents="none" />

        {/* Center Rhombus (Diamond) Lines */}
        <polygon
          points={`${cx},0 ${w},${cy} ${cx},${h} 0,${cy}`}
          fill="none"
          stroke="var(--chart-grid-stroke)"
          strokeWidth="2"
          pointerEvents="none"
        />

        {/* 2b. Aspect lines from the selected house to the houses it influences */}
        {selectedHouse !== null &&
          aspectTargets.map((target, lineIdx) => {
            const from = chambers[selectedHouse - 1]?.contentPos;
            const to = chambers[target - 1]?.contentPos;
            if (!from || !to) return null;
            // Stop short of both token stacks so the line never runs through
            // planet labels; the tinted house + arrow still mark the target.
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const len = Math.hypot(dx, dy) || 1;
            const startTrim = Math.min(20, len * 0.2);
            const endTrim = Math.min(28, len * 0.25);
            return (
              <line
                key={`aspect-${selectedHouse}-${target}`}
                className="aspect-line"
                style={{ animationDelay: `${lineIdx * 60}ms` }}
                x1={from.x + (dx / len) * startTrim}
                y1={from.y + (dy / len) * startTrim}
                x2={to.x - (dx / len) * endTrim}
                y2={to.y - (dy / len) * endTrim}
                stroke="var(--gold-vivid)"
                strokeWidth="1.8"
                markerEnd={`url(#${uid}-aspectArrow)`}
                pointerEvents="none"
              />
            );
          })}

        {/* 3. Foreground: Rashi Seals, LAGNA Apex & Borderless Planet Tokens */}
        {chambers.map((ch) => {
          const data = houseData[ch.house - 1];
          const planets = data ? data.planets : [];
          const isHovered = hoveredHouse === ch.house;
          const signAria = lang === "ne"
            ? (t.zodiac.signs[data.signName as keyof typeof t.zodiac.signs] || data.signName)
            : data.signName;
          const planetAria = planets.map((p) =>
            lang === "ne"
              ? (t.planets.names[p.name as keyof typeof t.planets.names] || p.name)
              : p.name,
          );
          const houseAria = `${lang === "ne" ? "भाव" : "House"} ${ch.house}, ${signAria}${
            planetAria.length > 0 ? `: ${planetAria.join(", ")}` : ""
          }`;

          return (
            <g
              key={`content-${ch.house}`}
              className="chart-house"
              role={onSelectHouse ? "button" : undefined}
              tabIndex={onSelectHouse ? 0 : undefined}
              aria-label={onSelectHouse ? houseAria : undefined}
              onMouseEnter={() => setHoveredHouse(ch.house)}
              onMouseLeave={() => setHoveredHouse(null)}
              onClick={onSelectHouse ? () => handleHouseTap(ch.house) : undefined}
              onKeyDown={onSelectHouse ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleHouseTap(ch.house);
                }
              } : undefined}
              onFocus={() => setHoveredHouse(ch.house)}
              onBlur={() => setHoveredHouse((prev) => prev === ch.house ? null : prev)}
              style={{ cursor: onSelectHouse ? "pointer" : "default", pointerEvents: "all" }}
            >
              {/* Full-chamber hit and focus area so the target covers the whole house. */}
              {onSelectHouse && (
                <polygon points={ch.polygon} fill="transparent" pointerEvents="all" aria-hidden="true" />
              )}
              {/* Shaped keyboard focus ring (shown only for :focus-visible). */}
              {onSelectHouse && (
                <polygon
                  className="chart-focus-ring"
                  points={ch.polygon}
                  fill="none"
                  stroke="var(--gold-bright)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  pointerEvents="none"
                  aria-hidden="true"
                />
              )}
              {/* Rashi Zodiac Number (Clean classical numeral, no white ball) */}
              <g transform={`translate(${ch.signPos.x}, ${ch.signPos.y})`}>
                {(isHovered || selectedHouse === ch.house) && (
                  <circle
                    r="13"
                    fill="var(--gold-dim)"
                    stroke="var(--gold-vivid)"
                    strokeWidth="1.2"
                  />
                )}
                <text
                  className="chart-sign-num"
                  x="0"
                  y="5"
                  textAnchor="middle"
                  fill={isHovered ? "var(--gold-bright)" : "var(--chart-badge-text)"}
                  fontSize="17"
                  fontWeight="800"
                  fontFamily="var(--font-serif)"
                >
                  {num(data.signNum)}
                </text>
              </g>

              {/* House 1 Stacked Apex Label: LAGNA + degree below in wider part of diamond */}
              {ch.house === 1 && (
                <g pointerEvents="none">
                  <text
                    className="chart-lagna-label"
                    x={cx}
                    y="45"
                    textAnchor="middle"
                    fill="var(--gold-vivid)"
                    fontSize="13.5"
                    fontWeight="700"
                    fontFamily="var(--font-sans)"
                    letterSpacing="1.4"
                  >
                    {lang === "ne" ? "लग्न" : "LAGNA"}
                  </text>
                  {vKey === "D1" && (
                    <text
                      className="chart-lagna-degree"
                      x={cx}
                      y="62"
                      textAnchor="middle"
                      fill="var(--text-mid)"
                      fontSize="12"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      {num(`${chart.ascendant.degree_in_sign.toFixed(1)}°`)}
                    </text>
                  )}
                </g>
              )}

            </g>
          );
        })}

        {/* 4. Planet Tokens: soft pill chips in a sibling layer.
            They are not nested inside the house buttons, so no interactive
            element sits inside another interactive element. Keyed by varga
            so tokens settle in on D1/D9/D10 switch. */}
        <g className="chart-token-layer">
          {chambers.flatMap((ch) => {
            const data = houseData[ch.house - 1];
            const planets = data ? data.planets : [];
            const n = planets.length;
            if (n === 0) return [];

            const layout = getNorthIndianTokenLayout(ch.house, n, vKey);
            const tightSide = ch.house === 3 || ch.house === 5 || ch.house === 9 || ch.house === 11;
            const half = Math.ceil(n / 2);
            const rowCount = layout.dense ? half : n;

            return planets.map((p, pIdx) => {
              const col = layout.dense ? (pIdx < half ? 0 : 1) : 0;
              const row = layout.dense ? (pIdx < half ? pIdx : pIdx - half) : pIdx;
              const posX = layout.dense ? (col === 0 ? -layout.colOffsetX : layout.colOffsetX) : 0;
              const posY = (row - (rowCount - 1) / 2) * layout.stepY;
              const style = GRAHA_STYLES[p.key] || {
                abbr: p.label, name: p.name, color: "var(--text-high)", bg: "var(--bg-subtle)", border: "var(--border-subtle)"
              };

              const labelText = lang === "ne"
                ? (t.planets.abbreviations[p.name as keyof typeof t.planets.abbreviations] || p.label)
                : p.label;
              const degreeText = layout.showDegrees && n <= 2 && p.degree ? num(p.degree) : undefined;
              const baseParts = {
                label: labelText,
                retro: p.isRetro || undefined,
                degree: degreeText,
              };
              // Text only pills: abbreviation, degree, R for retrograde.
              // The dignity word joins only when the pill still fits the
              // chamber; otherwise it is named in the inspector below.
              const dignityWord = p.dignity?.label || undefined;
              const widthBudget = layout.dense ? 0 : tightSide ? 92 : 118;
              const withDignity = dignityWord
                ? estimateNorthIndianTokenWidth(layout.fontSize, { ...baseParts, dignity: dignityWord })
                : 0;
              const shownDignity = dignityWord && withDignity <= widthBudget ? dignityWord : undefined;
              const pillWidth = estimateNorthIndianTokenWidth(layout.fontSize, {
                ...baseParts,
                dignity: shownDignity,
              });
              // Invisible hit area keeps each token easy to tap.
              const hitWidth = Math.max(pillWidth + 12, 48);
              const hitHeight = Math.max(layout.pillH + 14, 40);
              const pillAria = [
                p.name,
                p.degree ? `${p.degree}` : "",
                p.isRetro ? "retrograde" : "",
                p.dignity?.label || "",
              ].filter(Boolean).join(", ");
              const isSelectedToken = selectedPlanet === p.name;

              return (
                <g
                  key={`${vKey}-${ch.house}-${pIdx}`}
                  transform={`translate(${ch.contentPos.x + posX}, ${ch.contentPos.y + posY})`}
                  data-planet={p.name}
                  data-pill-width={pillWidth}
                  role={onSelectPlanet ? "button" : undefined}
                  tabIndex={onSelectPlanet ? 0 : undefined}
                  aria-label={onSelectPlanet ? `${pillAria}. ${lang === "ne" ? "विवरण हेर्नुहोस्" : "Show details"}` : undefined}
                  aria-pressed={onSelectPlanet ? isSelectedToken : undefined}
                  style={{
                    cursor: onSelectPlanet ? "pointer" : undefined,
                    pointerEvents: onSelectPlanet ? "all" : "none",
                  }}
                  onClick={(e) => {
                    if (!onSelectPlanet) return;
                    e.stopPropagation();
                    onSelectPlanet(isSelectedToken ? null : p.name);
                  }}
                  onKeyDown={(e) => {
                    if (!onSelectPlanet) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelectPlanet(isSelectedToken ? null : p.name);
                    }
                  }}
                >
                  <g className="token-settle">
                    <rect
                      x={-hitWidth / 2}
                      y={-hitHeight / 2}
                      width={hitWidth}
                      height={hitHeight}
                      fill="transparent"
                      pointerEvents="all"
                    />
                    <rect
                      x={-pillWidth / 2}
                      y={-layout.pillH / 2}
                      width={pillWidth}
                      height={layout.pillH}
                      rx={layout.pillH / 2}
                      fill={style.bg}
                      stroke={isSelectedToken ? "var(--gold-bright)" : style.border}
                      strokeWidth={isSelectedToken ? 1.8 : 0.9}
                      pointerEvents="none"
                    />
                    <text
                      x="0"
                      y={layout.fontSize * 0.36}
                      textAnchor="middle"
                      fontSize={layout.fontSize}
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                      pointerEvents="none"
                    >
                      <tspan fill={style.color}>{labelText}</tspan>
                      {p.isRetro && (
                        <tspan fill="var(--amber)" fontSize={layout.fontSize - 1.5} fontWeight="800">
                          {" R"}
                        </tspan>
                      )}
                      {shownDignity && (
                        <tspan
                          fill={p.dignity.isExalted ? "var(--emerald)" : p.dignity.isDebilitated ? "var(--rose)" : "var(--gold-vivid)"}
                          fontSize={Math.max(9.5, layout.fontSize - 2.5)}
                          fontWeight="700"
                        >
                          {` ${shownDignity}`}
                        </tspan>
                      )}
                      {degreeText && (
                        <tspan
                          fill="var(--text-mid)"
                          fontSize={Math.max(9.5, layout.fontSize - 2.2)}
                          fontWeight="500"
                          fontFamily="var(--font-mono)"
                        >
                          {` ${degreeText}`}
                        </tspan>
                      )}
                    </text>
                  </g>
                </g>
              );
            });
          })}
        </g>
      </svg>

      {/* Interactive Bhava Inspector Strip */}
      <div
        className="card"
        style={{
          marginTop: "var(--space-3)",
          padding: "var(--space-2-5) var(--space-4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-3)",
          fontSize: "var(--type-label)",
          background: "var(--bg-card)",
          border: "1px solid var(--border-card)",
          borderRadius: "var(--radius-md)",
          width: "100%",
          maxWidth: `${size}px`,
          minHeight: "46px",
          transition: "border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease",
        }}
      >
        {activeHouseData && activeBhavaMeta ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
              <span style={{ color: "var(--gold-bright)", fontWeight: 700, fontFamily: "var(--font-serif)" }}>
                {activeBhavaMeta.title}
              </span>
              <span style={{ color: "var(--border-subtle)" }}>|</span>
              <span style={{ color: "var(--cyan-vivid)", fontWeight: 600 }}>
                {activeBhavaMeta.sanskrit}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "var(--type-micro)", flexWrap: "wrap" }}>
              <span style={{ color: "var(--text-high)", fontWeight: 600 }}>
                {lang === "ne" ? (t.zodiac.signs[activeHouseData.signName as keyof typeof t.zodiac.signs] || activeHouseData.signName) : `${activeHouseData.signName} (${activeHouseData.signSanskrit})`}
              </span>
              <span style={{ color: "var(--border-subtle)" }}>·</span>
              <span style={{ color: "var(--gold-vivid)", fontWeight: 600 }}>{lang === "ne" ? `स्वामी: ${t.planets.names[activeHouseData.lord as keyof typeof t.planets.names] || activeHouseData.lord}` : `Lord: ${activeHouseData.lord}`}</span>
              <span style={{ color: "var(--border-subtle)" }}>·</span>
              <span style={{ color: "var(--text-mid)", display: "inline-flex", flexWrap: "wrap", gap: "8px" }}>
                {activeHouseData.planets.length > 0
                  ? activeHouseData.planets.map((p, idx) => {
                      const style = GRAHA_STYLES[p.key];
                      const pName = lang === "ne" ? (t.planets.names[p.name as keyof typeof t.planets.names] || p.name) : p.name;
                      const degText = p.degree ? ` ${num(p.degree)}` : "";
                      const retroText = p.isRetro ? (lang === "ne" ? ", वक्री" : ", retrograde") : "";
                      const nakLabel = p.nakshatra
                        ? formatNakshatra(p.nakshatra, t.nakshatras.names, lang)
                        : "";
                      const nakAndDig = [nakLabel, p.dignity?.label || "Neutral"].filter(Boolean).join(" · ");
                      return (
                        <span key={idx} style={{ color: style?.color || "var(--text-high)", fontWeight: 600 }}>
                          {pName}
                          <span style={{ color: "var(--text-mid)", fontWeight: 500, fontFamily: "var(--font-mono)" }}>
                            {degText}{retroText}
                          </span>
                          {nakAndDig && (
                            <span style={{ color: "var(--text-low)", fontWeight: 400 }}>
                              {` (${nakAndDig})`}
                            </span>
                          )}
                        </span>
                      );
                    })
                  : (lang === "ne" ? "ग्रह छैन" : "No grahas")}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
              <span style={{ color: "var(--text-low)", fontSize: "0.82rem" }}>
                {lang === "ne" ? "लग्न" : "Lagna"}: <strong style={{ color: "var(--gold-bright)", fontFamily: "var(--font-mono)" }}>{lang === "ne" ? (t.zodiac.signs[vargaAsc.sign as keyof typeof t.zodiac.signs] || vargaAsc.sign) : vargaAsc.sign} {num(vargaAsc.degreeInSign.toFixed(1))}°</strong>
              </span>
              <span style={{ color: "var(--border-subtle)" }}>|</span>
              <span style={{ color: "var(--text-low)", fontSize: "0.82rem" }}>
                {lang === "ne" ? "चन्द्र" : "Moon"}: <strong style={{ color: "var(--text-high)", fontFamily: "var(--font-mono)" }}>{vargaMoon ? `${lang === "ne" ? (t.zodiac.signs[vargaMoon.sign as keyof typeof t.zodiac.signs] || vargaMoon.sign) : vargaMoon.sign} ${num(vargaMoon.degreeInSign.toFixed(1))}°` : "Moon"}</strong>
              </span>
            </div>
            {interactive && (
              <span style={{ color: "var(--text-mid)", fontSize: "0.76rem" }}>
                {lang === "ne" ? "विवरण हेर्न भाव वा ग्रहमा क्लिक गर्नुहोस्" : "Tap a house or planet to inspect"}
              </span>
            )}
          </div>
        )}
      </div>

      {selectedHouse !== null && (
        <div
          style={{
            marginTop: "6px",
            fontSize: "12.5px",
            color: "var(--text-mid)",
            textAlign: "center",
            display: "flex",
            gap: "14px",
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <span>
            <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "var(--gold-bright)", verticalAlign: "-1px" }} />{" "}
            {lang === "ne" ? `छानिएको भाव ${num(selectedHouse)}` : `Selected house ${selectedHouse}`}
          </span>
          {aspectTargets.length > 0 && (
            <span>
              <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "var(--cyan-vivid)", verticalAlign: "-1px" }} />{" "}
              {lang === "ne" ? "दृष्टि पर्ने भावहरू" : "Houses it influences"}
            </span>
          )}
          {rulerHouse !== null && rulerHouse !== selectedHouse && (
            <span>
              <span aria-hidden="true" style={{ display: "inline-block", width: 14, borderTop: "2px dashed var(--gold-vivid)", verticalAlign: "middle" }} />{" "}
              {lang === "ne" ? `स्वामी बसेको भाव ${num(rulerHouse)}` : `Where its lord sits (house ${rulerHouse})`}
            </span>
          )}
        </div>
      )}

      {/* Symbol Legend Micro-Footer */}
      {showLegend && (
        <div
          style={{
            marginTop: "6px",
            fontSize: "12.5px",
            color: "var(--text-mid)",
            letterSpacing: "0.02em",
            textAlign: "center",
          }}
        >
          {t.kundali.legend}
        </div>
      )}
    </div>
  );
});

NorthIndianChart.displayName = "NorthIndianChart";
