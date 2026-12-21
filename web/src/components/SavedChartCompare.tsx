"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GitCompare, RefreshCw, X } from "lucide-react";
import type { BirthDataInput, ChartData } from "@/lib/types";
import type { SavedChartItem } from "@/lib/api";
import { fetchChart } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { canonicalPlanetName } from "@/lib/dashaTree";
import { formatDateByLang, formatDegree, formatNakshatra, formatNumber } from "@/lib/i18n/formatters";

interface Props {
  open: boolean;
  onClose: () => void;
  charts: SavedChartItem[];
  initialAId?: string;
}

interface CompareColumn {
  slot: "A" | "B";
  item: SavedChartItem;
  chart: ChartData | null;
}

function ChartFacts({ item, chart }: { item: SavedChartItem; chart: ChartData }) {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);

  const signName = (sign: string | undefined) =>
    sign ? (t.zodiac.signs as Record<string, string>)[sign] ?? sign : "—";
  const planetName = (lord: string | undefined) => {
    if (!lord) return "—";
    const key = canonicalPlanetName(lord);
    return isNe ? t.planets.names[key as keyof typeof t.planets.names] || key : key;
  };
  const nakName = (name: string | undefined) =>
    name ? formatNakshatra(name, t.nakshatras.names, lang) : "—";

  const b = item.birth;
  const dateText = formatDateByLang(b.year, b.month, b.day, lang);
  const timeText = `${formatNumber(String(b.hour).padStart(2, "0"), lang)}:${formatNumber(
    String(b.minute).padStart(2, "0"),
    lang
  )}`;
  const placeText = b.place_name || `${b.latitude.toFixed(2)}, ${b.longitude.toFixed(2)}`;

  const moon = chart.planets?.find((p) => canonicalPlanetName(p.name) === "Moon");
  const md = chart.dashas?.current_md;
  const ad = chart.dashas?.current_ad;
  const pd = chart.dashas?.current_pd;

  const rows: { label: string; value: string; sub?: string }[] = [
    {
      label: L("Birth date and time", "जन्म मिति र समय"),
      value: `${dateText} · ${timeText}`,
    },
    {
      label: L("Birthplace", "जन्म स्थान"),
      value: placeText,
    },
    {
      label: L("Lagna", "लग्न"),
      value: `${signName(chart.ascendant?.sign)} ${formatDegree(chart.ascendant?.degree_in_sign ?? 0, lang, 1)}`,
      sub: chart.ascendant?.nakshatra ? nakName(chart.ascendant.nakshatra) : undefined,
    },
    {
      label: L("Moon", "चन्द्र"),
      value: moon ? `${signName(moon.sign)} ${formatDegree(moon.degree_in_sign, lang, 1)}` : "—",
      sub: moon ? `${nakName(moon.nakshatra)} · ${L("Pada", "चरण")} ${formatNumber(moon.pada, lang)}` : undefined,
    },
    {
      label: L("Current Dasha", "हालको दशा"),
      value: md || ad || pd
        ? [md, ad, pd].filter(Boolean).map((p) => planetName(p!.lord)).join(" / ")
        : "—",
      sub: md && ad && pd
        ? L("Mahadasha / Antardasha / Pratyantardasha", "महादशा / अन्तरदशा / प्रत्यन्तरदशा")
        : undefined,
    },
  ];

  return (
    <dl className="saved-compare-facts">
      {rows.map((row) => (
        <div key={row.label} className="saved-compare-fact">
          <dt>{row.label}</dt>
          <dd>
            <span>{row.value}</span>
            {row.sub && <span className="saved-compare-fact-sub">{row.sub}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Side-by-side comparison of two saved charts. Each chart is calculated with
 * the stateless fetchChart call so the chart open in the main workspace is
 * not replaced.
 */
export const SavedChartCompare: React.FC<Props> = ({ open, onClose, charts, initialAId }) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);

  const [aId, setAId] = useState("");
  const [bId, setBId] = useState("");
  const [chartA, setChartA] = useState<ChartData | null>(null);
  const [chartB, setChartB] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cacheRef = useRef<Map<string, ChartData>>(new Map());
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const itemA = charts.find((c) => c.id === aId) ?? null;
  const itemB = charts.find((c) => c.id === bId) ?? null;
  const hasTwoCharts = charts.length >= 2;

  // Choose two different charts when the dialog opens.
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const first = charts.find((c) => c.id === initialAId) ?? charts[0] ?? null;
    const second = charts.find((c) => c.id !== first?.id) ?? null;
    setAId(first?.id ?? "");
    setBId(second?.id ?? "");
    setError(null);
    setAttempt(0);
  }, [open, charts, initialAId]);

  // Keep selections valid if the saved list changes.
  useEffect(() => {
    if (!open || charts.length === 0 || !aId) return;
    if (!charts.some((c) => c.id === aId)) {
      const first = charts[0];
      setAId(first.id);
      if (bId === first.id || !charts.some((c) => c.id === bId)) {
        setBId(charts.find((c) => c.id !== first.id)?.id ?? "");
      }
    } else if (!charts.some((c) => c.id === bId) || bId === aId) {
      setBId(charts.find((c) => c.id !== aId)?.id ?? "");
    }
  }, [open, charts, aId, bId]);

  // Fetch the two selected charts (cached per saved-chart id).
  useEffect(() => {
    if (!open || !aId || !bId || aId === bId) return;
    const cache = cacheRef.current;
    const cachedA = cache.get(aId) ?? null;
    const cachedB = cache.get(bId) ?? null;
    setChartA(cachedA);
    setChartB(cachedB);
    setError(null);
    const missing = [
      !cachedA && itemA ? { id: aId, birth: itemA.birth } : null,
      !cachedB && itemB ? { id: bId, birth: itemB.birth } : null,
    ].filter(Boolean) as { id: string; birth: BirthDataInput }[];
    if (missing.length === 0) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all(
      missing.map(async (entry) => ({
        id: entry.id,
        chart: await fetchChart(entry.birth),
      }))
    )
      .then((results) => {
        results.forEach((r) => cache.set(r.id, r.chart));
        if (!active) return;
        if (cache.has(aId)) setChartA(cache.get(aId) ?? null);
        if (cache.has(bId)) setChartB(cache.get(bId) ?? null);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error && err.message ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, aId, bId, attempt, itemA, itemB]);

  // Escape closes, body scroll locks, and focus returns to the trigger.
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
      previousFocus?.focus?.();
    };
  }, [open, onClose]);

  const columns: CompareColumn[] = useMemo(() => {
    const cols: CompareColumn[] = [];
    if (itemA) cols.push({ slot: "A", item: itemA, chart: chartA });
    if (itemB) cols.push({ slot: "B", item: itemB, chart: chartB });
    return cols;
  }, [itemA, itemB, chartA, chartB]);

  if (!open || typeof document === "undefined") return null;
  const waitsForCharts = !error && (loading || (columns.length === 2 && (!chartA || !chartB)));

  const modal = (
    <div
      className="saved-compare-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="card saved-compare-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-compare-title"
      >
        <div className="saved-compare-head">
          <div>
            <span className="modal-eyebrow">
              <GitCompare size={13} aria-hidden="true" /> {L("Saved charts", "सुरक्षित कुण्डलीहरू")}
            </span>
            <h2 id="saved-compare-title" className="saved-compare-title">
              {L("Compare two charts side by side", "दुई कुण्डली पन्छेपन्छे तुलना गर्नुहोस्")}
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="native-btn"
            aria-label={L("Close chart comparison", "कुण्डली तुलना बन्द गर्नुहोस्")}
            title={L("Close", "बन्द गर्नुहोस्")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {!hasTwoCharts ? (
          <p className="saved-compare-message">
            {L(
              "Save at least two charts to compare them.",
              "तुलना गर्न कम्तीमा दुई कुण्डली सुरक्षित गर्नुहोस्।"
            )}
          </p>
        ) : (
          <>
            <div className="saved-compare-pickers">
              <label htmlFor="saved-compare-a">
                <span>{L("Chart A", "कुण्डली क")}</span>
                <select
                  id="saved-compare-a"
                  value={aId}
                  onChange={(e) => setAId(e.target.value)}
                >
                  {charts.map((c) => (
                    <option key={c.id} value={c.id} disabled={c.id === bId}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="saved-compare-b">
                <span>{L("Chart B", "कुण्डली ख")}</span>
                <select
                  id="saved-compare-b"
                  value={bId}
                  onChange={(e) => setBId(e.target.value)}
                >
                  {charts.map((c) => (
                    <option key={c.id} value={c.id} disabled={c.id === aId}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {error && (
              <div className="saved-compare-error" role="alert">
                <span>
                  {L("Could not cast one of the charts: ", "कुण्डलीहरूमध्ये एक गणना हुन सकेन: ")}
                  {error}
                </span>
                <button
                  type="button"
                  className="native-btn"
                  onClick={() => {
                    setAttempt((v) => v + 1);
                  }}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  {L("Try again", "फेरि प्रयास गर्नुहोस्")}
                </button>
              </div>
            )}

            {waitsForCharts ? (
              <div className="saved-compare-loading" role="status" aria-live="polite">
                <span className="place-picker-spinner place-picker-spinner-inline" aria-hidden="true" />
                <span>{L("Casting both charts...", "दुवै कुण्डली गणना हुँदैछन्...")}</span>
              </div>
            ) : (
              <div className="saved-compare-grid">
                {columns.map((col) => (
                  <section
                    key={col.slot}
                    className="saved-compare-col"
                    aria-label={`${L("Chart", "कुण्डली")} ${col.slot}: ${col.item.label}`}
                  >
                    <div className="saved-compare-col-head">
                      <span className="badge badge-gold">{col.slot}</span>
                      <h3>{col.item.label}</h3>
                    </div>
                    {col.chart ? (
                      <ChartFacts item={col.item} chart={col.chart} />
                    ) : (
                      <div className="saved-compare-col-missing" role="status">
                        {error
                          ? L("Chart not available.", "कुण्डली उपलब्ध छैन।")
                          : L("Casting chart...", "कुण्डली गणना हुँदैछ...")}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
