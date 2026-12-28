"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Clock, FileText, Printer, RotateCcw, Sparkles } from "lucide-react";
import { BirthDataInput, ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { useChart } from "@/context/ChartContext";
import { shiftBirthMinutes } from "@/lib/lagnaBoundary";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { KundaliView } from "@/components/KundaliView";
import { PlanetsTable } from "@/components/PlanetsTable";
import { CalculationNote } from "@/components/CalculationNote";
import { AshtakavargaView } from "@/components/AshtakavargaView";
import { YogasView } from "@/components/YogasView";
import { SpecialLagnasView } from "@/components/SpecialLagnasView";
import { ChakraView } from "@/components/ChakraView";
import { VarshaphalView } from "@/components/VarshaphalView";
import { ShadbalaView } from "@/components/ShadbalaView";
import { KpView } from "@/components/KpView";
import { BhavaChalitView } from "@/components/BhavaChalitView";
import { HouseSidebar, PlanetSidebar } from "@/components/HouseSidebar";
import { HouseMatrix } from "@/components/HouseMatrix";
import { KEY_TERMS, SIGN_LORDS, ZODIAC_ORDER } from "@/lib/beginnerGuide";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { KundaliSnapshot } from "@/components/KundaliSnapshot";
import { ChartInsightCard } from "@/components/ChartInsightCard";

interface Props {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  birthData: BirthDataInput;
  chartData: ChartData | null;
  loadingChart: boolean;
  chartError: string | null;
  selectedVarga: string;
  onVargaChange: (varga: string) => void;
  onPrintCheena: () => void;
  onAsk: (question: string, context: string) => void;
  onOpenPlanner: () => void;
}

const PLANET_ORDER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

function normalizePlanetKey(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("rahu") || lower.includes("north")) return "Rahu";
  if (lower.includes("ketu") || lower.includes("south")) return "Ketu";
  return name;
}

export const KundaliWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  chartData,
  loadingChart,
  chartError,
  selectedVarga,
  onVargaChange,
  onPrintCheena,
  onAsk,
  onOpenPlanner,
}) => {
  const { t, lang, num } = useLanguage();
  const { calculateChart } = useChart();
  const isNe = lang === "ne";

  // Rectification scrubber & placement delta tracking
  const [rectifyBase, setRectifyBase] = useState<BirthDataInput | null>(null);
  const [rectifyOffset, setRectifyOffset] = useState<number>(0);
  const prevChartRef = useRef<ChartData | null>(null);
  const [placementDeltas, setPlacementDeltas] = useState<Array<{ body: string; from: string; to: string }>>([]);

  useEffect(() => {
    if (!chartData) {
      prevChartRef.current = null;
      setPlacementDeltas([]);
      return;
    }
    const prev = prevChartRef.current;
    if (prev && prev !== chartData) {
      const deltas: Array<{ body: string; from: string; to: string }> = [];
      if (prev.ascendant.sign !== chartData.ascendant.sign) {
        deltas.push({ body: "Lagna", from: prev.ascendant.sign, to: chartData.ascendant.sign });
      }
      const prevMap = new Map(
        [...prev.planets, prev.rahu, prev.ketu].filter(Boolean).map((p) => [p.name, p.sign]),
      );
      for (const p of [...chartData.planets, chartData.rahu, chartData.ketu].filter(Boolean)) {
        const oldSign = prevMap.get(p.name);
        if (oldSign && oldSign !== p.sign) {
          deltas.push({ body: p.name, from: oldSign, to: p.sign });
        }
      }
      setPlacementDeltas(deltas);
    }
    prevChartRef.current = chartData;
  }, [chartData]);

  const handleRectify = (deltaMin: number) => {
    const base = rectifyBase ?? birthData;
    if (!rectifyBase) setRectifyBase(birthData);
    const nextOffset = rectifyOffset + deltaMin;
    setRectifyOffset(nextOffset);
    calculateChart(shiftBirthMinutes(base, nextOffset));
  };

  const handleRectifyReset = () => {
    if (!rectifyBase) return;
    const orig = rectifyBase;
    setRectifyBase(null);
    setRectifyOffset(0);
    calculateChart(orig);
  };

  const [beginnerLabels, setBeginnerLabels] = useState<boolean>(() => {
    try {
      return localStorage.getItem("nakshatra_beginner_labels") !== "off";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("nakshatra_beginner_labels", beginnerLabels ? "on" : "off");
    } catch {}
  }, [beginnerLabels]);

  // The right-hand comparison chart has its own varga, kept different from
  // the primary chart so the pair always compares two distinct vargas.
  const [rightVarga, setRightVarga] = useState<string>(() =>
    selectedVarga === "D9" ? "D10" : "D9"
  );

  const handleLeftVargaChange = (varga: string) => {
    if (varga === rightVarga) {
      setRightVarga(varga === "D9" ? "D10" : "D9");
    }
    onVargaChange(varga);
  };

  // Beginner exploration: tapped house on the D1 chart, its aspect
  // targets (blue houses + lines) and where its lord sits.
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  const [selectedPlanet, setSelectedPlanet] = useState<string | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedHouse(null);
    setSelectedPlanet(null);
  }, [chartData, selectedVarga, rightVarga]);

  // On narrow screens the inspector renders below the charts; bring it into
  // view after a tap so the selection is visible without hunting for it.
  useEffect(() => {
    if (selectedHouse === null && selectedPlanet === null) return;
    if (typeof window === "undefined" || window.innerWidth >= 1180) return;
    const timer = window.setTimeout(() => {
      inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [selectedHouse, selectedPlanet]);

  const planetKey = selectedPlanet ? normalizePlanetKey(selectedPlanet) : null;
  const aspectTargets =
    selectedHouse !== null && chartData
      ? Array.from(
          new Set(
            (chartData.vedic_aspects || [])
              .filter((a) => a.source_house === selectedHouse)
              .map((a) => a.target_house)
          )
        )
      : planetKey && chartData
        ? Array.from(
            new Set(
              (chartData.vedic_aspects || [])
                .filter((a) => normalizePlanetKey(a.planet) === planetKey)
                .map((a) => a.target_house)
            )
          )
        : [];

  const handleSelectHouse = (house: number | null) => {
    setSelectedPlanet(null);
    setSelectedHouse(house);
  };

  const handleSelectPlanet = (planet: string | null) => {
    setSelectedHouse(null);
    setSelectedPlanet(planet);
  };

  const rulerHouse = (() => {
    if (selectedHouse === null || !chartData) return null;
    const ascIdx = ZODIAC_ORDER.indexOf(chartData.ascendant.sign);
    const sign = ZODIAC_ORDER[(ascIdx + selectedHouse - 1) % 12];
    const lord = SIGN_LORDS[sign];
    const planet = [...chartData.planets, chartData.rahu, chartData.ketu]
      .filter(Boolean)
      .find((p) => normalizePlanetKey(p.name) === lord);
    return planet?.house ?? null;
  })();

  const aspectGroups = useMemo(() => {
    const aspects = chartData?.vedic_aspects ?? [];
    const groups = new Map<
      string,
      { label: string; sourceHouse: number; targets: number[]; planets: string[] }
    >();
    for (const a of aspects) {
      const key = normalizePlanetKey(a.planet);
      const group =
        groups.get(key) ?? { label: a.planet, sourceHouse: a.source_house, targets: [], planets: [] };
      if (!group.targets.includes(a.target_house)) group.targets.push(a.target_house);
      for (const p of a.aspected_planets ?? []) {
        if (!group.planets.includes(p)) group.planets.push(p);
      }
      groups.set(key, group);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => {
        const ia = PLANET_ORDER.indexOf(a);
        const ib = PLANET_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      })
      .map(([, group]) => group);
  }, [chartData]);

  const tabs: WorkspaceTabItem[] = [
    { id: "overview", label: isNe ? `${selectedVarga} + ${rightVarga} र ग्रह` : `${selectedVarga} + ${rightVarga} & Grahas` },
    { id: "shadbala", label: isNe ? "षड्बल" : "Shadbala" },
    { id: "bhava-chalit", label: isNe ? "भाव चलित" : "Bhava Chalit" },
    { id: "kp", label: isNe ? "के.पी. (KP)" : "KP Sub-Lords" },
    { id: "ashtakavarga", label: isNe ? "अष्टकवर्ग" : "Ashtakavarga" },
    { id: "yogas", label: isNe ? "योगहरू" : "Yogas" },
    { id: "special-lagnas", label: isNe ? "विशेष लग्न" : "Special Lagnas" },
    { id: "chakra", label: isNe ? "चक्र" : "Chakras" },
    { id: "varshaphal", label: isNe ? "वर्षफल" : "Varshaphal" },
    { id: "cheena", label: isNe ? "चिना (PDF)" : "Cheena (PDF)" },
  ];

  const activeSub = tabs.some((tab) => tab.id === subTab) ? subTab : "overview";

  const leftIsD1 = selectedVarga === "D1";
  const rightIsD1 = rightVarga === "D1";
  const inspectorOpen = selectedHouse !== null || selectedPlanet !== null;

  const leftTitle =
    selectedVarga === "D1"
      ? t.kundali.lagnaChart
      : selectedVarga === "D9"
        ? t.kundali.navamshaChart
        : t.kundali.divisionalChart;
  const rightTitle =
    rightVarga === "D1"
      ? t.kundali.lagnaChart
      : rightVarga === "D9"
        ? t.kundali.navamshaChart
        : t.kundali.comparisonChart;

  const ayanamsaName = (chartData?.ayanamsa?.name || "")
    .replace("jhora_", "JHora ")
    .replace(/_/g, " ")
    .trim();
  const houseSystemRaw = birthData.house_system || "WholeSign";
  const houseSystemName =
    houseSystemRaw === "WholeSign" || houseSystemRaw === "Whole Sign"
      ? isNe ? "पूर्ण राशि" : "Whole Sign"
      : houseSystemRaw === "Equal" || houseSystemRaw === "Equal House"
        ? isNe ? "समान भाव" : "Equal House"
        : houseSystemRaw;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <WorkspaceHeader workspace="kundali" subTab={activeSub} compact />
      <div className="workspace-tabs-shell">
        <WorkspaceTabs
          tabs={tabs}
          activeTab={activeSub}
          onChange={onSubTabChange}
          ariaLabel={isNe ? "कुण्डली खण्डहरू" : "Kundali sections"}
        />
      </div>

      {!chartData && loadingChart && !chartError && (
        <div className="card" style={{ padding: "var(--space-5)", color: "var(--text-mid)" }}>
          {isNe ? "जन्म कुण्डली गणना हुँदैछ..." : "Calculating natal chart..."}
        </div>
      )}

      {!chartData && !loadingChart && !chartError && (
        <div className="card" style={{ padding: "var(--space-5)", color: "var(--text-mid)" }}>
          {t.kundali.noChartData}
        </div>
      )}

      {chartData && activeSub === "overview" && (
        <div key={activeSub} className="fade-up-soft kundali-overview">
          <ChartInsightCard birthData={birthData} enabled={!!chartData} onAsk={onAsk} onOpenPlanner={onOpenPlanner} />
          <div className="kundali-overview-bar">
            <p className="kundali-tap-hint">{t.kundali.tapHint}</p>
            <button
              type="button"
              onClick={() => setBeginnerLabels((v) => !v)}
              aria-pressed={beginnerLabels}
              className={`chip kundali-guide-toggle${beginnerLabels ? " active" : ""}`}
            >
              <BookOpen size={13} aria-hidden="true" />
              {t.kundali.houseMeanings}
            </button>
          </div>

          <KundaliSnapshot chartData={chartData} />

          <CalculationNote birth={birthData} />

          {/* Time-Travel / Rectification Scrubber & Placement Delta Pills */}
          <div
            className="kundali-rectify-bar"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "var(--space-2)",
              padding: "var(--space-2) var(--space-3)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "var(--type-micro)", fontWeight: 600, color: "var(--text-mid)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Clock size={12} aria-hidden="true" />
                {isNe ? "समय सुधार:" : "Rectify time:"}
              </span>
              {([-15, -5, -1, 1, 5, 15] as const).map((delta) => (
                <button
                  key={delta}
                  type="button"
                  disabled={loadingChart}
                  onClick={() => handleRectify(delta)}
                  className="chip tabular-nums"
                  style={{ fontSize: "11px", padding: "2px 7px", height: "auto" }}
                >
                  {delta > 0 ? `+${delta}m` : `${delta}m`}
                </button>
              ))}
              {rectifyOffset !== 0 && (
                <button
                  type="button"
                  disabled={loadingChart}
                  onClick={handleRectifyReset}
                  className="native-btn native-btn-accent tabular-nums"
                  style={{ fontSize: "11px", padding: "2px 8px", height: "auto" }}
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>
                    {rectifyOffset > 0 ? `+${rectifyOffset}m` : `${rectifyOffset}m`} · {isNe ? "रिसेट" : "Reset"}
                  </span>
                </button>
              )}
            </div>

            {placementDeltas.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }} aria-live="polite">
                {placementDeltas.map((d) => (
                  <span key={d.body} className="badge badge-amber" style={{ fontSize: "11px" }}>
                    {d.body}: {d.from} → {d.to}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={`kundali-chart-layout${inspectorOpen ? " has-inspector" : ""}`}>
            <div className="dual-chart-grid">
              <section className="card chart-panel-card" aria-label={leftTitle}>
                <KundaliView
                  chart={chartData}
                  selectedVarga={selectedVarga}
                  onVargaChange={handleLeftVargaChange}
                  title={leftTitle}
                  disabledVarga={rightVarga}
                  size={520}
                  selectedHouse={leftIsD1 ? selectedHouse : null}
                  onSelectHouse={leftIsD1 ? handleSelectHouse : undefined}
                  aspectTargets={leftIsD1 ? aspectTargets : []}
                  rulerHouse={leftIsD1 ? rulerHouse : null}
                  selectedPlanet={leftIsD1 ? selectedPlanet : null}
                  onSelectPlanet={leftIsD1 ? handleSelectPlanet : undefined}
                  showLegend={false}
                />
              </section>

              <section className="card chart-panel-card" aria-label={rightTitle}>
                <KundaliView
                  chart={chartData}
                  selectedVarga={rightVarga}
                  onVargaChange={setRightVarga}
                  compactSelector
                  disabledVarga={selectedVarga}
                  title={rightTitle}
                  size={520}
                  selectedHouse={rightIsD1 ? selectedHouse : null}
                  onSelectHouse={rightIsD1 ? handleSelectHouse : undefined}
                  aspectTargets={rightIsD1 ? aspectTargets : []}
                  rulerHouse={rightIsD1 ? rulerHouse : null}
                  selectedPlanet={rightIsD1 ? selectedPlanet : null}
                  onSelectPlanet={rightIsD1 ? handleSelectPlanet : undefined}
                  showLegend={false}
                />
              </section>
            </div>

            {inspectorOpen && (
              <div className="kundali-inspector" ref={inspectorRef}>
                {selectedPlanet !== null ? (
                  <PlanetSidebar
                    chart={chartData}
                    planet={selectedPlanet}
                    onClose={() => setSelectedPlanet(null)}
                    onSelectHouse={(h) => {
                      setSelectedPlanet(null);
                      setSelectedHouse(h);
                    }}
                  />
                ) : selectedHouse !== null ? (
                  <HouseSidebar
                    chart={chartData}
                    house={selectedHouse}
                    onClose={() => setSelectedHouse(null)}
                    onSelectHouse={handleSelectHouse}
                  />
                ) : null}
              </div>
            )}
          </div>

          <div className="kundali-stage-foot">
            <span className="kundali-stage-legend">{t.kundali.legend}</span>
            <span className="kundali-stage-facts">
              {isNe ? "अयनांश" : "Ayanamsa"}: {ayanamsaName || "-"} · {houseSystemName}
            </span>
          </div>

          {beginnerLabels && (
            <section className="card kundali-house-key" aria-label={t.kundali.houseMeanings}>
              <HouseMatrix
                chart={chartData}
                selectedHouse={leftIsD1 ? selectedHouse : null}
                onSelectHouse={leftIsD1 ? handleSelectHouse : undefined}
                aspectTargets={leftIsD1 ? aspectTargets : []}
              />
            </section>
          )}

          <details className="card kundali-guide">
            <summary>{t.kundali.plainKey}</summary>
            <div className="kundali-guide-grid">
              {(["Lagna", "Dasha", "Yoga", "Dosha"] as const).map((term) => (
                <div key={term} className="kundali-guide-item">
                  <strong>{term}</strong>: {isNe ? KEY_TERMS[term].ne : KEY_TERMS[term].en}
                </div>
              ))}
            </div>
          </details>

          <PlanetsTable chart={chartData} birth={birthData} varga={selectedVarga} />

          {aspectGroups.length > 0 && (
            <section className="card kundali-drishti">
              <div className="kundali-section-head">
                <h3>{t.kundali.drishtiTitle}</h3>
                <p>{t.kundali.drishtiSubtitle}</p>
              </div>
              <div className="drishti-grid">
                {aspectGroups.map((group) => (
                  <div key={group.label} className="drishti-card">
                    <div className="drishti-card-head">
                      <span className="drishti-planet">
                        {isNe
                          ? t.planets.names[group.label as keyof typeof t.planets.names] || group.label
                          : group.label}
                      </span>
                      <span className="drishti-house">
                        {t.kundali.houseTag.replace("{house}", num(group.sourceHouse))}
                      </span>
                    </div>
                    <div className="drishti-row">
                      <span className="drishti-label">{t.kundali.aspectsHouses}</span>
                      <span className="drishti-chips">
                        {group.targets.map((h) => (
                          <span key={h} className="drishti-chip">
                            {isNe ? `भाव ${num(h)}` : `H${h}`}
                          </span>
                        ))}
                      </span>
                    </div>
                    {group.planets.length > 0 && (
                      <div className="drishti-row">
                        <span className="drishti-label">{t.kundali.aspectsPlanets}:</span>
                        <span className="drishti-planets-list">{group.planets.join(", ")}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {chartData && activeSub === "shadbala" && <ShadbalaView chart={chartData} />}

      {chartData && activeSub === "bhava-chalit" && <BhavaChalitView chart={chartData} />}

      {chartData && activeSub === "kp" && <KpView chart={chartData} />}

      {chartData && activeSub === "ashtakavarga" && (
        <AshtakavargaView ashtakavarga={chartData.ashtakavarga} />
      )}

      {chartData && activeSub === "yogas" && <YogasView birth={birthData} />}

      {chartData && activeSub === "special-lagnas" && <SpecialLagnasView birth={birthData} />}

      {chartData && activeSub === "chakra" && <ChakraView birth={birthData} />}

      {chartData && activeSub === "varshaphal" && <VarshaphalView birth={birthData} />}

      {chartData && activeSub === "cheena" && (
        <div className="card cheena-panel fade-up-soft">
          <div className="cheena-panel-head">
            <div>
              <p className="editorial-kicker">{isNe ? "प्रिन्टयोग्य चिना" : "Print-ready patrika"}</p>
              <h2 className="serif-section cheena-panel-title">
                {isNe ? "जन्म चिना / प्रिन्टयोग्य कुण्डली" : "Janma Cheena / Printable Horoscope"}
              </h2>
              <p className="cheena-panel-meta">
                {isNe
                  ? `${birthData.place_name || "स्थान"} • ${birthData.year}-${String(birthData.month).padStart(2, "0")}-${String(birthData.day).padStart(2, "0")} • लग्न: ${chartData.ascendant.sign}`
                  : `${birthData.place_name || "Birthplace"} • ${birthData.year}-${String(birthData.month).padStart(2, "0")}-${String(birthData.day).padStart(2, "0")} • Lagna: ${chartData.ascendant.sign}`}
              </p>
            </div>
            <button type="button" onClick={onPrintCheena} className="btn-primary cheena-print-btn">
              <Printer size={15} aria-hidden="true" />
              <span>{isNe ? "चिना प्रिन्ट / PDF सेभ गर्नुहोस्" : "Print / Save Cheena PDF"}</span>
            </button>
          </div>
          <div className="cheena-steps">
            {[
              {
                icon: <FileText size={16} aria-hidden="true" />,
                title: isNe ? "पारम्परिक ढाँचा" : "Classical sheet",
                desc: isNe
                  ? "D1, D9, दशा र ग्रह सारणीसहितको पूर्ण चिना।"
                  : "Complete Cheena with D1, D9, dashas and the graha table.",
              },
              {
                icon: <BookOpen size={16} aria-hidden="true" />,
                title: isNe ? "पढ्न सजिलो" : "Print tuned",
                desc: isNe
                  ? "कालो मसीमा सेतो कागज, A4 पृष्ठका लागि मिलाइएको।"
                  : "Ink on white paper, laid out for an A4 sheet.",
              },
              {
                icon: <Sparkles size={16} aria-hidden="true" />,
                title: isNe ? "PDF का रूपमा" : "Save as PDF",
                desc: isNe
                  ? "'Save as PDF' छानेर सुरक्षित गर्नुहोस्।"
                  : "Choose 'Save as PDF' in the print dialog to keep a copy.",
              },
            ].map((step) => (
              <div key={step.title} className="cheena-step">
                <span className="cheena-step-icon" aria-hidden="true">
                  {step.icon}
                </span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="cheena-note">
            {isNe
              ? "प्रिन्ट संवाद नखुलेमा ब्राउजरमा यो साइटको पपअप र प्रिन्ट अनुमति दिनुहोस्।"
              : "If the dialog does not open, allow popups and printing for this site, then try again."}
          </p>
        </div>
      )}
    </div>
  );
};
