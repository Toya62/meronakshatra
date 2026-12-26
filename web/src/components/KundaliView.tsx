"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChartData } from "@/lib/types";
import { NorthIndianChart } from "@/components/NorthIndianChart";
import { exportPngToFile, exportSvgToFile } from "@/lib/chartExport";
import { useLanguage } from "@/context/LanguageContext";
import { VARGA_NAMES, VARGA_NAMES_NE, VARGA_SHORT_NAMES, VARGA_SHORT_NAMES_NE } from "@/lib/varga";
import { Download, Check, Image as ImageIcon } from "lucide-react";

interface Props {
  chart: ChartData;
  selectedVarga: string;
  onVargaChange: (varga: string) => void;
  /** Show the varga selector in the chart header. */
  showVargaSelector?: boolean;
  /** Secondary chart: compact select only (no D1/D9/D10 quick chips). */
  compactSelector?: boolean;
  /** Varga already shown by the other panel; hidden from this select. */
  disabledVarga?: string;
  /** Chart title, e.g. "Lagna Chart". */
  title?: string;
  size?: number;
  selectedHouse?: number | null;
  onSelectHouse?: (house: number | null) => void;
  aspectTargets?: number[];
  rulerHouse?: number | null;
  selectedPlanet?: string | null;
  onSelectPlanet?: (planet: string | null) => void;
  showLegend?: boolean;
}

const VARGAS = [
  "D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12",
  "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60",
];

const QUICK_VARGAS = ["D1", "D9", "D10"] as const;

export const KundaliView: React.FC<Props> = ({
  chart,
  selectedVarga,
  onVargaChange,
  showVargaSelector = true,
  compactSelector = false,
  disabledVarga,
  title,
  size = 520,
  selectedHouse = null,
  onSelectHouse,
  aspectTargets = [],
  rulerHouse = null,
  selectedPlanet = null,
  onSelectPlanet,
  showLegend = true,
}) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const [exporting, setExporting] = useState<"png" | "svg" | null>(null);
  const [exportSuccess, setExportSuccess] = useState<"png" | "svg" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const successTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (successTimer.current !== null) window.clearTimeout(successTimer.current);
    };
  }, []);

  const handleExport = async (format: "png" | "svg") => {
    if (!svgRef.current) return;
    setExporting(format);
    setExportError(null);
    const filename = `nakshatra_${selectedVarga.toLowerCase()}_chart`;

    try {
      if (format === "png") {
        await exportPngToFile(svgRef.current, filename, 2);
      } else {
        exportSvgToFile(svgRef.current, filename);
      }
      setExportSuccess(format);
      if (successTimer.current !== null) window.clearTimeout(successTimer.current);
      successTimer.current = window.setTimeout(() => setExportSuccess(null), 2000);
    } catch (err) {
      console.error("Failed to export chart:", err);
      setExportError(t.kundali.exportFailed);
    } finally {
      setExporting(null);
    }
  };

  const selectableVargas = VARGAS.filter((v) => v !== disabledVarga);
  const vargaName = (isNe ? VARGA_NAMES_NE[selectedVarga] : undefined) || VARGA_NAMES[selectedVarga] || selectedVarga;

  return (
    <div className="chart-panel">
      {(title || showVargaSelector) && (
        <header className="chart-panel-head">
          <div className="chart-panel-heading">
            {title && <h2 className="chart-panel-title">{title}</h2>}
            <span className="chart-panel-varga">
              <b>{selectedVarga}</b>
              <span>{vargaName}</span>
            </span>
          </div>
          <div className="chart-panel-actions">
            {showVargaSelector && !compactSelector && (
              <div className="chart-quick-vargas" role="group" aria-label={t.kundali.quickVargas}>
                {QUICK_VARGAS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onVargaChange(v)}
                    className={`chip chart-varga-chip${selectedVarga === v ? " active" : ""}`}
                    aria-pressed={selectedVarga === v}
                    disabled={v === disabledVarga}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            {showVargaSelector && (
              <select
                aria-label={t.kundali.selectVarga}
                value={selectedVarga}
                onChange={(e) => onVargaChange(e.target.value)}
                className="chart-varga-select"
              >
                {selectableVargas.map((v) => (
                  <option key={v} value={v}>
                    {v} · {(isNe ? VARGA_SHORT_NAMES_NE[v] : undefined) || VARGA_SHORT_NAMES[v] || VARGA_NAMES[v] || v}
                  </option>
                ))}
              </select>
            )}
            <div className="chart-export-actions">
              <button
                type="button"
                onClick={() => handleExport("png")}
                disabled={exporting !== null}
                className="chart-export-btn"
                title={t.kundali.exportPngTitle}
                aria-label={`${t.kundali.exportPng} (${selectedVarga})`}
                aria-busy={exporting === "png"}
              >
                {exporting === "png" ? (
                  <span className="chart-export-loading" aria-hidden="true">…</span>
                ) : exportSuccess === "png" ? (
                  <Check size={14} color="var(--emerald)" aria-hidden="true" />
                ) : (
                  <ImageIcon size={14} aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleExport("svg")}
                disabled={exporting !== null}
                className="chart-export-btn"
                title={t.kundali.exportSvgTitle}
                aria-label={`${t.kundali.exportSvg} (${selectedVarga})`}
                aria-busy={exporting === "svg"}
              >
                {exporting === "svg" ? (
                  <span className="chart-export-loading" aria-hidden="true">…</span>
                ) : exportSuccess === "svg" ? (
                  <Check size={14} color="var(--emerald)" aria-hidden="true" />
                ) : (
                  <Download size={14} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {exportError && (
        <p className="chart-export-error" role="alert">
          {exportError}
        </p>
      )}

      <div className="chart-panel-canvas">
        <NorthIndianChart
          ref={svgRef}
          chart={chart}
          varga={selectedVarga}
          size={size}
          selectedHouse={selectedHouse}
          onSelectHouse={onSelectHouse}
          aspectTargets={aspectTargets}
          rulerHouse={rulerHouse}
          selectedPlanet={selectedPlanet}
          onSelectPlanet={onSelectPlanet}
          showLegend={showLegend}
        />
      </div>
    </div>
  );
};
