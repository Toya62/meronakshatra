"use client";

import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { BirthDataInput, ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { KundaliView } from "@/components/KundaliView";
import { PlanetsTable } from "@/components/PlanetsTable";
import { AshtakavargaView } from "@/components/AshtakavargaView";
import { YogasView } from "@/components/YogasView";
import { SpecialLagnasView } from "@/components/SpecialLagnasView";
import { ChakraView } from "@/components/ChakraView";
import { VarshaphalView } from "@/components/VarshaphalView";
import { ShadbalaView } from "@/components/ShadbalaView";
import { KpView } from "@/components/KpView";
import { BhavaChalitView } from "@/components/BhavaChalitView";
import { VARGA_NAMES } from "@/lib/varga";
import { houseLabels } from "@/lib/houseLabels";
import { HouseSidebar } from "@/components/HouseSidebar";
import { SIGN_LORDS, ZODIAC_ORDER } from "@/lib/beginnerGuide";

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
}) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";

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

  const rightVarga = selectedVarga === "D9" ? "D10" : "D9";

  // Beginner exploration: tapped house on the D1 chart, its aspect
  // targets (blue houses + lines) and where its lord sits.
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  useEffect(() => {
    setSelectedHouse(null);
  }, [chartData, selectedVarga]);

  const aspectTargets =
    selectedHouse !== null && chartData
      ? Array.from(
          new Set(
            (chartData.vedic_aspects || [])
              .filter((a) => a.source_house === selectedHouse)
              .map((a) => a.target_house)
          )
        )
      : [];

  const rulerHouse = (() => {
    if (selectedHouse === null || !chartData) return null;
    const ascIdx = ZODIAC_ORDER.indexOf(chartData.ascendant.sign);
    const sign = ZODIAC_ORDER[(ascIdx + selectedHouse - 1) % 12];
    const lord = SIGN_LORDS[sign];
    const planet = [...chartData.planets, chartData.rahu, chartData.ketu]
      .filter(Boolean)
      .find((p) => p.name === lord);
    return planet?.house ?? null;
  })();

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

  const activeSub = tabs.some((t) => t.id === subTab) ? subTab : "overview";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-3)",
          flexWrap: "wrap",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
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

      {chartData && activeSub === "overview" && (
        <div key={activeSub} className="fade-up-soft" style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
          {/* Quick Divisional Switcher (D1 / D9 / D10) */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {(["D1", "D9", "D10"] as const).map((v) => {
              const active = selectedVarga === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => onVargaChange(v)}
                  className="native-btn transition-smooth"
                  style={{
                    padding: "5px 12px",
                    borderRadius: "999px",
                    fontSize: "0.8125rem",
                    fontWeight: active ? 600 : 500,
                    background: active ? "rgba(216, 178, 110, 0.14)" : "var(--bg-subtle)",
                    color: active ? "var(--gold-vivid)" : "var(--text-mid)",
                    borderColor: active ? "var(--gold-border)" : "var(--border-subtle)",
                  }}
                >
                  {v}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setBeginnerLabels((v) => !v)}
              aria-pressed={beginnerLabels}
              className="native-btn transition-smooth"
              style={{
                marginLeft: "auto",
                padding: "5px 12px",
                borderRadius: "999px",
                fontSize: "0.8125rem",
                fontWeight: beginnerLabels ? 600 : 500,
                background: beginnerLabels ? "rgba(216, 178, 110, 0.14)" : "var(--bg-subtle)",
                color: beginnerLabels ? "var(--gold-vivid)" : "var(--text-mid)",
                borderColor: beginnerLabels ? "var(--gold-border)" : "var(--border-subtle)",
              }}
            >
              {isNe ? "भाव अर्थहरू" : "House meanings"}
            </button>
          </div>
          <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: 0 }}>
            {isNe
              ? "कुनै पनि भावमा क्लिक गर्नुहोस्: त्यसको अर्थ, जोडिएका भावहरू र स्वामी कहाँ छ देखिन्छ।"
              : "Tap any house on the Lagna chart to see what it means, which houses it connects to, and where its lord sits."}
          </p>

          {/* Authentic Side-by-Side D1 Lagna + Independent Right-Chart Varga */}
          <div
            style={{
              display: "flex",
              gap: "var(--space-4)",
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
          <div className="dual-chart-grid" style={{ flex: "1 1 560px", minWidth: 0 }}>
            <div className="card" style={{ padding: "var(--space-4)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", minHeight: "34px", marginBottom: "var(--space-2)" }}>
                <span className="serif-section" style={{ fontSize: "0.95rem", color: "var(--gold-bright)", whiteSpace: "nowrap" }}>
                  {selectedVarga === "D1"
                    ? (isNe ? "लग्न कुण्डली (D1)" : "Lagna Chart (D1)")
                    : (isNe ? `विभागीय कुण्डली (${selectedVarga})` : `Divisional Chart (${selectedVarga})`)}
                </span>
                <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "56%" }}>
                  {VARGA_NAMES[selectedVarga] || selectedVarga}
                </span>
              </div>
              <KundaliView
                chart={chartData}
                selectedVarga={selectedVarga}
                onVargaChange={onVargaChange}
                size={480}
                selectedHouse={selectedVarga === "D1" ? selectedHouse : null}
                onSelectHouse={selectedVarga === "D1" ? setSelectedHouse : undefined}
                aspectTargets={selectedVarga === "D1" ? aspectTargets : []}
                rulerHouse={selectedVarga === "D1" ? rulerHouse : null}
              />
            </div>

            <div className="card" style={{ padding: "var(--space-4)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", minHeight: "34px", marginBottom: "var(--space-2)" }}>
                <span className="serif-section" style={{ fontSize: "0.95rem", color: "var(--gold-bright)", whiteSpace: "nowrap" }}>
                  {rightVarga === "D9"
                    ? (isNe ? "नवांश कुण्डली (D9)" : "Navamsha Chart (D9)")
                    : (isNe ? `तुलना कुण्डली (${rightVarga})` : `Comparison (${rightVarga})`)}
                </span>
                <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "56%" }}>
                  {VARGA_NAMES[rightVarga] || rightVarga}
                </span>
              </div>
              <KundaliView
                chart={chartData}
                selectedVarga={rightVarga}
                onVargaChange={onVargaChange}
                showVargaSelector={false}
                size={480}
              />
            </div>
          </div>

          {selectedHouse !== null && selectedVarga === "D1" && (
            <div style={{ flex: "0 1 340px", minWidth: "min(100%, 300px)" }}>
              <HouseSidebar
                chart={chartData}
                house={selectedHouse}
                onClose={() => setSelectedHouse(null)}
                onSelectHouse={setSelectedHouse}
              />
            </div>
          )}
          </div>

          {beginnerLabels && (
            <div className="hero-house-labels" aria-label={isNe ? "भाव अर्थहरू" : "House meanings"}>
              {houseLabels(isNe).map((label, i) => (
                <span key={label} className="hero-house-label">
                  <b>H{i + 1}</b>
                  <span>{label}</span>
                </span>
              ))}
            </div>
          )}

          <PlanetsTable chart={chartData} varga={selectedVarga} />

          {chartData.vedic_aspects && chartData.vedic_aspects.length > 0 && (
            <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div>
                <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-high)", margin: 0 }}>
                  {isNe ? "ग्रह दृष्टि" : "Graha Drishti"}
                </h3>
                <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
                  {isNe
                    ? "पाराशरी भाव दृष्टि: कुन ग्रहले कुन भाव हेर्छ।"
                    : "Parashari house aspects: which houses each graha aspects."}
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))", gap: "var(--space-2)" }}>
                {Object.entries(
                  chartData.vedic_aspects.reduce<Record<string, typeof chartData.vedic_aspects>>(
                    (acc, a) => {
                      (acc[a.planet] = acc[a.planet] || []).push(a);
                      return acc;
                    },
                    {}
                  )
                ).map(([planet, aspects]) => (
                  <div
                    key={planet}
                    style={{
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "var(--radius-sm)",
                      padding: "var(--space-2) var(--space-3)",
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "var(--type-label)", color: "var(--gold-bright)" }}>
                      {planet}
                      <span style={{ color: "var(--text-mid)", fontWeight: 500 }}>
                        {isNe ? ` (भाव ${aspects[0].source_house})` : ` (house ${aspects[0].source_house})`}
                      </span>
                    </div>
                    <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
                      {isNe ? "हेर्ने भाव: " : "Aspects houses "}
                      {aspects.map((a) => a.target_house).join(", ")}
                      {aspects.some((a) => a.aspected_planets && a.aspected_planets.length > 0) && (
                        <>
                          {" · "}
                          {aspects
                            .flatMap((a) => a.aspected_planets || [])
                            .filter((v, i, arr) => arr.indexOf(v) === i)
                            .join(", ")}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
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
        <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-3)" }}>
            <div>
              <h2 className="serif-section" style={{ fontSize: "1.15rem", color: "var(--gold-bright)", margin: 0 }}>
                {isNe ? "जन्म चिना / प्रिन्टयोग्य कुण्डली" : "Janma Cheena / Printable Horoscope"}
              </h2>
              <p style={{ margin: "4px 0 0", color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
                {isNe
                  ? `${birthData.place_name || "स्थान"} • ${birthData.year}-${String(birthData.month).padStart(2, "0")}-${String(birthData.day).padStart(2, "0")} • लग्न: ${chartData.ascendant.sign}`
                  : `${birthData.place_name || "Birthplace"} • ${birthData.year}-${String(birthData.month).padStart(2, "0")}-${String(birthData.day).padStart(2, "0")} • Lagna: ${chartData.ascendant.sign}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onPrintCheena}
              className="native-btn native-btn-accent"
            >
              <Printer size={14} aria-hidden="true" />
              <span>{isNe ? "चिना प्रिन्ट / PDF सेभ गर्नुहोस्" : "Print / Save Cheena PDF"}</span>
            </button>
          </div>
          <p style={{ margin: 0, color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
            {isNe
              ? "माथिको बटन थिच्दा ब्राउजरको प्रिन्ट संवाद खुल्नेछ, जहाँबाट 'Save as PDF' छनोट गरी पारम्परिक चिना डाउनलोड गर्न सकिन्छ।"
              : "Clicking Print opens your browser print dialog formatted for a traditional Janma Cheena sheet. Choose 'Save as PDF' to export."}
          </p>
        </div>
      )}
    </div>
  );
};
