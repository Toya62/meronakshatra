"use client";

import React, { useEffect, useState } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { ShieldAlert, CheckCircle2, Orbit, ArrowRight } from "lucide-react";
import { BirthDataInput, SadeSatiScanReport } from "@/lib/types";
import { DoshaCenterReport, fetchDoshas, fetchSadeSatiScan } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { houseLabels } from "@/lib/houseLabels";
import { formatSadeSatiPhase } from "@/lib/i18n/formatters";
import { ChartRequiredState } from "./EmptyState";

interface Props {
  birth?: BirthDataInput;
  onOpenKalsarp?: () => void;
  onCreateChart?: () => void;
}

export const DoshasView: React.FC<Props> = ({ birth, onOpenKalsarp, onCreateChart }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const [report, setReport] = useState<DoshaCenterReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<SadeSatiScanReport | null>(null);
  const [scanUnavailable, setScanUnavailable] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!birth) return;
    let active = true;
    setScan(null);
    setScanUnavailable(false);
    fetchSadeSatiScan(birth)
      .then((data) => {
        if (active) setScan(data);
      })
      .catch(() => {
        if (active) setScanUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, [birth, retryNonce]);

  useEffect(() => {
    if (!birth) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchDoshas(birth)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load doshas");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [birth, retryNonce]);

  if (!birth) {
    return <ChartRequiredState onCreateChart={onCreateChart} />;
  }

  const translateSign = (s: string) =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;
  const labels = houseLabels(isNe);
  const sadePhaseLabels = {
    rising: t.transits.phaseRising,
    peak: t.transits.phasePeak,
    setting: t.transits.phaseSetting,
  };
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentSadePeriod = scan?.sade_sati_periods.find((p) => p.start <= todayStr && todayStr <= p.end);
  const nextSadePeriod = scan?.sade_sati_periods.find((p) => p.start > todayStr);
  const shownSadePeriods = [currentSadePeriod ?? nextSadePeriod].filter(
    (p): p is NonNullable<typeof p> => Boolean(p)
  );
  const mangalReferences: { label: string; houses: number[] }[] = [
    { label: isNe ? "लग्नबाट" : "From Lagna", houses: report?.mangalik.afflicted_houses_lagna ?? [] },
    { label: isNe ? "चन्द्रमाबाट" : "From Moon", houses: report?.mangalik.afflicted_houses_moon ?? [] },
    { label: isNe ? "शुक्रबाट" : "From Venus", houses: report?.mangalik.afflicted_houses_venus ?? [] },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <header style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "var(--space-4)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <ShieldAlert size={20} color="var(--gold-vivid)" aria-hidden="true" />
          <h2 className="serif-section" style={{ margin: 0, color: "var(--text-high)" }}>
            {t.doshas.title}
          </h2>
        </div>
        <p style={{ margin: "6px 0 0", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
          {t.doshas.subtitle}
        </p>
      </header>

      {loading && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: "180px", borderRadius: "var(--radius-md)" }} />
          ))}
        </div>
      )}

      {error && <ErrorRetryState message={error} onRetry={() => setRetryNonce((n) => n + 1)} />}

      {report && !loading && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "var(--space-5)" }}>
          {/* 1. Mangalik (Kuja) Dosha */}
          <section
            style={{
              padding: "var(--space-5)",
              background: "var(--bg-card)",
              border: "1px solid var(--border-card)",
              borderTop: `3px solid ${report.mangalik.is_manglik && !report.mangalik.is_cancelled ? "var(--rose)" : "var(--emerald)"}`,
              borderRadius: "var(--radius-md)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-3)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
              <h3 style={{ margin: 0, fontSize: "var(--type-heading)", color: "var(--text-high)" }}>
                {t.doshas.mangalikTitle}
              </h3>
              <span
                className="chip"
                style={{
                  fontSize: "var(--type-micro)",
                  borderColor: report.mangalik.is_manglik && !report.mangalik.is_cancelled ? "rgba(244,63,94,0.35)" : "rgba(16,185,129,0.35)",
                  color: report.mangalik.is_manglik && !report.mangalik.is_cancelled ? "var(--rose)" : "var(--emerald)",
                }}
              >
                {report.mangalik.is_cancelled
                  ? t.doshas.mangalikCancelled
                  : report.mangalik.is_manglik
                    ? t.doshas.mangalikPresent
                    : t.doshas.mangalikAbsent}
              </span>
            </div>

            <div style={{ display: "flex", gap: "var(--space-4)", fontSize: "var(--type-small)", color: "var(--text-mid)", fontVariantNumeric: "tabular-nums" }}>
              <span>
                {isNe ? "तीव्रता" : "Severity"}: <strong style={{ color: "var(--text-high)" }}>{report.mangalik.severity}</strong>
              </span>
              <span>
                {isNe ? "अङ्क" : "Score"}: <strong style={{ color: "var(--gold-bright)" }}>{num(report.mangalik.score)}</strong>
              </span>
            </div>

            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "var(--space-2)", display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
              <div style={{ fontSize: "var(--type-micro)", fontWeight: 600, color: "var(--gold-vivid)" }}>
                {isNe ? "आधार: मङ्गल कहाँ छ" : "Basis: where Mars sits"}
              </div>
              {mangalReferences.map((row) => (
                <div key={row.label} style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  <span style={{ color: "var(--text-low)", minWidth: "84px" }}>{row.label}</span>
                  <span style={{ color: row.houses.length ? "var(--text-high)" : "var(--text-mid)", fontWeight: row.houses.length ? 600 : 400 }}>
                    {row.houses.length
                      ? row.houses.map((h) => (isNe ? `भाव ${num(h)} (${labels[h - 1] || ""})` : `House ${h} (${labels[h - 1] || ""})`)).join(", ")
                      : (isNe ? "छैन" : "None")}
                  </span>
                </div>
              ))}
              <p style={{ margin: "4px 0 0", lineHeight: 1.55 }}>
                {isNe
                  ? "मङ्गल लग्न, चन्द्र वा शुक्रबाट १, ४, ७, ८ वा १० नम्बर भावमा भएमा माङ्गलिक दोष बन्छ। शास्त्रीय नियमले यसलाई रद्द गर्न सक्छ। यो धेरै कुण्डलीमा देखिन्छ र खतरा होइन; विवाह मिलानमा हेरिने एक पक्ष मात्र हो।"
                  : "Mars in house 1, 4, 7, 8 or 10 from Lagna, Moon or Venus triggers Mangal Dosha. Classical rules can cancel it. It is common and not a danger; it is one factor in marriage matching."}
              </p>
            </div>

            {report.mangalik.cancellations.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "var(--space-2)" }}>
                <div style={{ fontSize: "var(--type-micro)", fontWeight: 600, color: "var(--emerald)", marginBottom: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                  <CheckCircle2 size={13} aria-hidden="true" />
                  {t.doshas.cancellationsLabel}
                </div>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.5 }}>
                  {report.mangalik.cancellations.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 2. Shani Sade Sati & Dhaiya */}
          <section
            style={{
              padding: "var(--space-5)",
              background: "var(--bg-card)",
              border: "1px solid var(--border-card)",
              borderTop: `3px solid ${report.sade_sati.sade_sati_active || report.sade_sati.dhaiya_active ? "var(--amber)" : "var(--emerald)"}`,
              borderRadius: "var(--radius-md)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-3)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
              <h3 style={{ margin: 0, fontSize: "var(--type-heading)", color: "var(--text-high)" }}>
                {t.doshas.sadeSatiTitle}
              </h3>
              <span
                className="chip"
                style={{
                  fontSize: "var(--type-micro)",
                  borderColor: report.sade_sati.sade_sati_active || report.sade_sati.dhaiya_active ? "rgba(245,158,11,0.35)" : "rgba(16,185,129,0.35)",
                  color: report.sade_sati.sade_sati_active || report.sade_sati.dhaiya_active ? "var(--amber)" : "var(--emerald)",
                }}
              >
                {report.sade_sati.sade_sati_active
                  ? t.doshas.sadeSatiActive
                  : report.sade_sati.dhaiya_active
                    ? t.doshas.dhaiyaActive
                    : t.doshas.shaniClear}
              </span>
            </div>

            <div style={{ fontSize: "var(--type-small)", color: "var(--text-high)", fontWeight: 500 }}>
              {formatSadeSatiPhase(report.sade_sati.phase, sadePhaseLabels)}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-2)", borderTop: "1px solid var(--border-subtle)", paddingTop: "var(--space-2)", fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
              <div>
                <div style={{ color: "var(--text-low)" }}>{t.doshas.natalMoonSign}</div>
                <strong style={{ color: "var(--text-high)", fontSize: "var(--type-small)" }}>{translateSign(report.sade_sati.natal_moon_sign)}</strong>
              </div>
              <div>
                <div style={{ color: "var(--text-low)" }}>{t.doshas.transitSaturnSign}</div>
                <strong style={{ color: "var(--cyan-vivid)", fontSize: "var(--type-small)" }}>{translateSign(report.sade_sati.transit_saturn_sign)}</strong>
              </div>
              <div>
                <div style={{ color: "var(--text-low)" }}>{t.doshas.houseFromMoon}</div>
                <strong style={{ color: "var(--gold-bright)", fontSize: "var(--type-small)", fontVariantNumeric: "tabular-nums" }}>
                  {num(report.sade_sati.house_from_moon)}
                </strong>
              </div>
            </div>

            {(shownSadePeriods.length > 0 || scanUnavailable) && (
              <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "var(--space-2)", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
                {shownSadePeriods.length > 0 ? (
                  <>
                    <div style={{ fontSize: "var(--type-micro)", fontWeight: 600, color: "var(--gold-vivid)", marginBottom: "4px" }}>
                      {currentSadePeriod
                        ? (isNe ? "अहिलेको साढे साती अवधि" : "Current Sade Sati window")
                        : (isNe ? "आउने साढे साती अवधि" : "Next Sade Sati window")}
                    </div>
                    {shownSadePeriods.map((p, idx) => (
                      <div key={`${p.start}-${idx}`} style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-2)", flexWrap: "wrap" }}>
                        <span>{formatSadeSatiPhase(p.phase, sadePhaseLabels)} · {translateSign(p.saturn_sign)}</span>
                        <span className="timing-date" style={{ fontVariantNumeric: "tabular-nums" }}>{num(p.start)} → {num(p.end)}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <span>{isNe ? "साढे सातीका मिति लोड हुन सकेनन्।" : "Sade Sati dates could not be loaded."}</span>
                )}
              </div>
            )}
          </section>

          {/* 3. Kalsarpa Yoga / Dosha */}
          <section
            style={{
              padding: "var(--space-5)",
              background: "var(--bg-card)",
              border: "1px solid var(--border-card)",
              borderTop: `3px solid ${report.kalsarp.has_kalsarp ? "var(--amber)" : "var(--emerald)"}`,
              borderRadius: "var(--radius-md)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-3)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
              <h3 style={{ margin: 0, fontSize: "var(--type-heading)", color: "var(--text-high)", display: "flex", alignItems: "center", gap: "6px" }}>
                <Orbit size={16} color="var(--gold-vivid)" aria-hidden="true" />
                {t.doshas.kalsarpTitle}
              </h3>
              <span
                className="chip"
                style={{
                  fontSize: "var(--type-micro)",
                  color: report.kalsarp.has_kalsarp ? "var(--amber)" : "var(--emerald)",
                }}
              >
                {report.kalsarp.has_kalsarp
                  ? report.kalsarp.kalsarp_type || report.kalsarp.classification || "Active"
                  : isNe
                    ? "कालसर्प योग छैन"
                    : "None"}
              </span>
            </div>

            <p style={{ margin: 0, fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55 }}>
              {report.kalsarp.description ||
                (report.kalsarp.has_kalsarp
                  ? (isNe ? "राहु र केतुको अक्ष भित्र ग्रहहरू सीमित छन्।" : "Planets are hemmed along the Rahu-Ketu nodal axis.")
                  : (isNe ? "जन्म कुण्डली कालसर्प दोषबाट मुक्त छ।" : "Your natal chart is free from Kalsarpa Dosha."))}
            </p>

            {onOpenKalsarp && (
              <button
                type="button"
                onClick={onOpenKalsarp}
                className="chip"
                style={{ alignSelf: "flex-start", marginTop: "auto", fontSize: "var(--type-micro)" }}
              >
                <span>{t.doshas.viewFullKalsarp}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
