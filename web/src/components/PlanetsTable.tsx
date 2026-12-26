"use client";

import React, { useMemo, useState } from "react";
import { BirthDataInput, ChartData } from "@/lib/types";
import { getVargaPositions, VARGA_SHORT_NAMES } from "@/lib/varga";
import {
  fetchChart,
  fetchChakra,
  fetchDoshas,
  fetchExtendedDashas,
  fetchPredictions,
  fetchRashiFal,
  fetchRemedies,
  fetchSpecialLagnas,
  fetchTransitWindow,
  fetchVarshaphal,
} from "@/lib/api";
import { buildFormattedChartExport } from "@/lib/exportChartJson";
import { Download, Table } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatNakshatra } from "@/lib/i18n/formatters";

interface Props {
  chart: ChartData;
  /** Birth details as entered, including birth-time confidence. */
  birth?: BirthDataInput;
  /** Selected divisional chart, e.g. "D1" or "D9". The table follows it. */
  varga?: string;
}

// Classical benefic / malefic classification
const BENEFICS  = new Set(["Jupiter", "Venus", "Moon", "Mercury"]);
const MALEFICS  = new Set(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);

function planetColor(name: string, isAsc: boolean): string {
  if (isAsc) return "var(--graha-asc, var(--gold-bright))";
  if (BENEFICS.has(name))  return "var(--emerald, #6ee7b7)";
  if (MALEFICS.has(name))  return "var(--rose, #fda4af)";
  return "var(--text-high)";
}

export const PlanetsTable: React.FC<Props> = ({ chart, birth, varga = "D1" }) => {
  const { t, lang, num } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const vKey = varga.toUpperCase();

  // Rows follow the selected divisional: sign/house from the backend varga
  // map, degree/nakshatra/pada derived in lib/varga. D1 is unchanged.
  const bodies = useMemo(
    () =>
      getVargaPositions(chart, vKey).map((b) => ({
        name: b.name,
        sign: b.sign,
        degree: b.degreeInSign,
        nakshatra: b.nakshatra,
        pada: b.pada,
        lord: b.nakshatraLord,
        house: b.house,
        retrograde: b.retrograde,
        isAsc: b.isAsc,
      })),
    [chart, vKey],
  );

  const handleDownloadJSON = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportNotice(null);
    try {
      // Send the user's chosen settings and birth-time confidence with every
      // request, so all sections match the chart on screen.
      const houseSystem = chart.house_system ?? chart.birth.house_system ?? birth?.house_system ?? "WholeSign";
      const exportBirth: BirthDataInput = {
        ...chart.birth,
        ...(birth ?? {}),
        ayanamsa: chart.ayanamsa.name,
        house_system: houseSystem,
      };
      const currentYear = new Date().getFullYear();
      const [
        chartRes,
        extRes,
        doshasRes,
        lagnasRes,
        varshaRes,
        varshaNextRes,
        chakraRes,
        remediesRes,
        predictionsRes,
        rashiFalRes,
        transitRes,
      ] = await Promise.allSettled([
        fetchChart(exportBirth),
        fetchExtendedDashas(exportBirth),
        fetchDoshas(exportBirth),
        fetchSpecialLagnas(exportBirth),
        fetchVarshaphal({ ...exportBirth, target_year: currentYear }),
        fetchVarshaphal({ ...exportBirth, target_year: currentYear + 1 }),
        fetchChakra(exportBirth),
        fetchRemedies(exportBirth),
        fetchPredictions(exportBirth),
        fetchRashiFal({ ...exportBirth, period: "daily" }),
        fetchTransitWindow(exportBirth, 180),
      ]);

      const warnings: string[] = [];
      const valueOrNull = <T,>(name: string, result: PromiseSettledResult<T>): T | null => {
        if (result.status === "fulfilled") return result.value;
        warnings.push(name);
        return null;
      };

      const freshChart = valueOrNull("chart (fresh calculation)", chartRes);
      const extendedDashas = valueOrNull("dashas.extended", extRes);
      const doshas = valueOrNull("doshas", doshasRes);
      const specialLagnas = valueOrNull("specialLagnas", lagnasRes);
      const varshaphal = valueOrNull("varshaphal", varshaRes);
      const varshaphalNextYear = valueOrNull("varshaphal_next_year", varshaNextRes);
      const chakra = valueOrNull("chakra", chakraRes);
      const remedies = valueOrNull("remedies", remediesRes);
      const predictions = valueOrNull("predictions", predictionsRes);
      const rashiFal = valueOrNull("rashi_fal", rashiFalRes);
      const transitWindow = valueOrNull("transits.window", transitRes);

      // Prefer the fresh chart: a chart restored from the browser cache can
      // hold old transits and old current-dasha pointers.
      const baseChart = freshChart ?? chart;
      const exportChart: ChartData = {
        ...baseChart,
        birth: {
          ...baseChart.birth,
          ...exportBirth,
        },
        house_system: baseChart.house_system ?? houseSystem,
      };

      const payload = buildFormattedChartExport(exportChart, {
        extendedDashas,
        doshas,
        specialLagnas,
        varshaphal,
        varshaphalNextYear,
        chakra,
        remedies,
        predictions,
        rashiFal,
        transitWindow,
        warnings,
      });
      // Minified so the file stays small enough for an AI to read in full.
      const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const dateSlug = `${exportBirth.year}-${String(exportBirth.month).padStart(2, "0")}-${String(exportBirth.day).padStart(2, "0")}`;
      a.download = `nakshatra_chart_${dateSlug}.json`;
      // The anchor must be in the document for the download to start in
      // Safari/WebKit; a detached anchor click is silently ignored there.
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (warnings.length > 0) {
        setExportNotice(
          lang === "ne"
            ? `केही भाग लोड हुन सकेनन्: ${warnings.join(", ")}`
            : `Some sections could not load: ${warnings.join(", ")}`
        );
      }
    } catch (err) {
      console.error("Failed to download chart JSON:", err);
      setExportError(
        lang === "ne"
          ? "JSON निर्यात हुन सकेन। फेरि प्रयास गर्नुहोस्।"
          : "JSON export failed. Please try again."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="card" style={{ padding: "var(--space-5)" }}>
      {/* Header */}
      <div className="ephemeris-head">
        <div className="ephemeris-title-wrap">
          <h3 className="ephemeris-title">
            <Table size={15} color="var(--gold-vivid)" aria-hidden="true" />
            <span>{lang === "ne" ? "ग्रह स्थिति तालिका" : "Planetary Ephemeris"}</span>
          </h3>
          <span className="ephemeris-badges">
            <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)" }}>
              {lang === "ne" ? "निरयण" : "Nirayana"}
            </span>
            <span
              className="badge badge-cyan"
              style={{ fontSize: "var(--type-micro)" }}
              title={vKey === "D1" ? undefined : "Divisional positions follow the selector above"}
            >
              {vKey} · {VARGA_SHORT_NAMES[vKey] || vKey}
            </span>
          </span>
        </div>
        <button
          onClick={handleDownloadJSON}
          disabled={exporting}
          className="btn-ghost"
          style={{ fontSize: "var(--type-label)", padding: "5px 10px" }}
          title="Download chart as a compact JSON file for AI reading"
        >
          <Download size={13} aria-hidden="true" />
          {exporting ? (lang === "ne" ? "निर्यात..." : "Exporting...") : "JSON"}
        </button>
      </div>
      <p className="ephemeris-scroll-hint">{t.kundali.swipeHint}</p>
      {exportError && (
        <p role="alert" style={{ margin: "0 0 var(--space-2)", fontSize: "var(--type-micro)", color: "var(--rose)" }}>
          {exportError}
        </p>
      )}
      {exportNotice && (
        <p role="status" style={{ margin: "0 0 var(--space-2)", fontSize: "var(--type-micro)", color: "var(--gold-bright)" }}>
          {exportNotice}
        </p>
      )}

      {/* Table: sticky first column on small screens; scrolls sideways so no
          column is crushed. Nakshatra wraps; padding is compact. */}
      <div
        className="ephemeris-table-wrap"
        role="region"
        tabIndex={0}
        aria-label={lang === "ne" ? "ग्रह स्थिति तालिका" : "Planetary positions table"}
      >
        <table
          className="stagger-rows ephemeris-table"
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "var(--type-label)",
            textAlign: "left",
          }}
          aria-label="Planetary positions"
        >
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--gold-border)",
                color: "var(--text-low)",
                fontSize: "var(--type-micro)",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {(lang === "ne"
                ? ["ग्रह", "राशि", "अंश", "भाव", "नक्षत्र", "पाद", "स्वामी", "गति"]
                : ["Graha", "Rasi", "Degree", "Bhava", "Nakshatra", "Pada", "Lord", "Motion"]
              ).map((h) => (
                <th key={h} style={{ padding: "8px 6px 10px", fontWeight: 600 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bodies.map((b, idx) => {
              const even = idx % 2 === 0;
              return (
                <tr
                  key={`${b.name}-${idx}`}
                  style={{
                    borderBottom: "1px solid var(--border-subtle)",
                    background: b.isAsc
                      ? "linear-gradient(90deg, var(--gold-dim) 0%, transparent 100%)"
                      : even
                      ? "var(--bg-subtle)"
                      : "transparent",
                    transition: "background 0.15s",
                  }}
                >
                  {/* Graha */}
                  <td
                    style={{
                      padding: "7px 6px",
                      fontWeight: 600,
                      color: planetColor(b.name, b.isAsc),
                      whiteSpace: "nowrap",
                    }}
                  >
                    {lang === "ne" ? (t.planets.names[b.name.replace(/ \(.*\)/, "") as keyof typeof t.planets.names] || b.name) : b.name}
                  </td>

                  {/* Sign */}
                  <td style={{ padding: "7px 6px" }}>
                    <span
                      className="chip"
                      style={{
                        fontSize: "var(--type-micro)",
                        padding: "2px 7px",
                        background: "var(--bg-subtle)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-high)",
                        cursor: "default",
                      }}
                    >
                      {lang === "ne" ? (t.zodiac.signs[b.sign as keyof typeof t.zodiac.signs] || b.sign) : b.sign}
                    </span>
                  </td>

                  {/* Degree */}
                  <td
                    className="data-mono"
                    style={{ padding: "7px 6px", color: "var(--text-mid)", whiteSpace: "nowrap" }}
                  >
                    {num(b.degree.toFixed(2))}°
                  </td>

                  {/* House */}
                  <td
                    style={{
                      padding: "7px 6px",
                      fontWeight: 600,
                      color: "var(--text-high)",
                      fontFamily: "var(--font-mono)",
                      fontSize: "var(--type-data)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {lang === "ne" ? `भाव ${num(b.house)}` : `H${b.house}`}
                  </td>

                  {/* Nakshatra: wraps instead of forcing the table wider */}
                  <td style={{ padding: "7px 6px", color: "var(--text-high)", lineHeight: 1.3 }}>
                    {formatNakshatra(b.nakshatra, t.nakshatras.names, lang)}
                  </td>

                  {/* Pada */}
                  <td
                    className="data-mono"
                    style={{ padding: "7px 6px", color: "var(--text-mid)" }}
                  >
                    {num(b.pada)}
                  </td>

                  {/* Lord */}
                  <td style={{ padding: "7px 6px", color: "var(--text-mid)", whiteSpace: "nowrap" }}>
                    {lang === "ne" ? (t.planets.names[b.lord as keyof typeof t.planets.names] || b.lord) : b.lord}
                  </td>

                  {/* Motion */}
                  <td style={{ padding: "7px 6px", whiteSpace: "nowrap" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                      {b.name === "Ascendant" ? (
                        <span style={{ color: "var(--text-low)" }}>-</span>
                      ) : b.name === "Rahu" || b.name === "Ketu" ? (
                        <span className="badge badge-gold">{lang === "ne" ? "सदैव वक्री" : "Always Retro"}</span>
                      ) : b.retrograde ? (
                        <span className="badge badge-rose">{lang === "ne" ? "वक्री" : "Retrograde"}</span>
                      ) : (
                        <span className="badge badge-emerald">{lang === "ne" ? "मार्गी" : "Direct"}</span>
                      )}
                      {(() => {
                        const rawPlanet = !b.isAsc ? chart.planets.find((p) => p.name === b.name) : undefined;
                        if (!rawPlanet?.combust) return null;
                        return (
                          <span
                            className="badge badge-amber"
                            title={
                              typeof rawPlanet.combustion_orb_deg === "number"
                                ? `Combust (${rawPlanet.combustion_orb_deg.toFixed(1)} deg from Sun)`
                                : "Combust (Asta)"
                            }
                          >
                            {lang === "ne" ? "अस्त" : "Combust"}
                          </span>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
