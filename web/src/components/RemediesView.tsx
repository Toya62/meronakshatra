"use client";

import React, { useState, useEffect } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BirthDataInput, RemediesReport } from "@/lib/types";
import { fetchRemedies, fetchRemedyPlan, fetchSavedRemedyPlan, type RemedyPlan } from "@/lib/api";
import { ChartRequiredState } from "./EmptyState";
import { useLanguage } from "@/context/LanguageContext";
import {
  ShieldCheck,
  RefreshCw,
  ClipboardList,
  MessageSquare,
  Flame,
  Compass,
  Info,
} from "lucide-react";

interface Props {
  birth?: BirthDataInput;
  onConsultClick?: (prompt: string) => void;
  onCreateChart?: () => void;
}

export const RemediesView: React.FC<Props> = ({ birth, onConsultClick, onCreateChart }) => {
  const { t, lang, num } = useLanguage();
  const [report, setReport] = useState<RemediesReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [filter, setFilter] = useState<"all" | "high" | "moderate">("all");
  const [showPrecautions, setShowPrecautions] = useState(true);
  const [plan, setPlan] = useState<RemedyPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);

  useEffect(() => {
    if (!birth) {
      setReport(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchRemedies(birth)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError((err as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [birth, retryNonce]);

  // Dated remedy plan (Phase 7, M6): saved plan first, otherwise generate one.
  useEffect(() => {
    if (!birth) {
      setPlan(null);
      return;
    }
    let cancelled = false;
    setPlanLoading(true);
    let sid: string | undefined;
    try {
      sid = localStorage.getItem("nakshatra_session_id") || undefined;
    } catch {}
    const loadPlan = async () => {
      try {
        const saved = sid ? await fetchSavedRemedyPlan(birth, sid) : null;
        if (!cancelled && saved) {
          setPlan(saved);
          return;
        }
        const fresh = await fetchRemedyPlan(birth, sid);
        if (!cancelled) setPlan(fresh);
      } catch {
        // The plan is optional; the remedies below still show.
      } finally {
        if (!cancelled) setPlanLoading(false);
      }
    };
    loadPlan();
    return () => {
      cancelled = true;
    };
  }, [birth, retryNonce]);

  if (!birth) {
    return (
      <div style={{ maxWidth: "var(--size-container)", margin: "0 auto", width: "100%" }}>
        <ChartRequiredState onCreateChart={onCreateChart} description={t.remedies.emptyDesc} />
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ maxWidth: "var(--size-container)", margin: "0 auto", width: "100%", padding: "var(--space-6)" }}>
        <div className="card" style={{ padding: "var(--space-8)", textAlign: "center" }}>
          <RefreshCw size={28} color="var(--gold-vivid)" className="spin" aria-hidden="true" style={{ margin: "0 auto var(--space-3)" }} />
          <h3 style={{ fontSize: "var(--type-heading)", color: "var(--gold-vivid)" }}>{t.remedies.synthesizing}</h3>
          <p style={{ color: "var(--text-mid)", fontSize: "var(--type-small)", marginTop: "var(--space-1)" }}>
            {t.remedies.synthesizingDesc}
          </p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div style={{ maxWidth: "var(--size-container)", margin: "0 auto", width: "100%", padding: "var(--space-6)" }}>
        <ErrorRetryState
          message={error || (lang === "ne" ? "उपाय गणना गर्न सकिएन।" : "Unable to compute remedies.")}
          onRetry={() => setRetryNonce((n) => n + 1)}
        />
      </div>
    );
  }

  // Filter planets
  const filteredPlanets = report.afflicted_planets.filter((p) => {
    if (filter === "high") return p.severity === "High";
    if (filter === "moderate") return p.severity === "Moderate";
    return true;
  });

  const highSeverityCount = report.afflicted_planets.filter((p) => p.severity === "High").length;
  const modSeverityCount = report.afflicted_planets.filter((p) => p.severity === "Moderate").length;
  const isSadeSatiActive = report.sade_sati_status.includes("ACTIVE");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", maxWidth: "var(--size-container-lg)", margin: "0 auto", width: "100%" }}>
      {/* ── Header Banner ── */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "var(--space-3)" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <ShieldCheck size={22} color="var(--gold-vivid)" aria-hidden="true" />
              <h2 style={{ fontSize: "var(--type-title)", fontWeight: 700, color: "var(--text-high)" }}>
                {t.remedies.title}
              </h2>
            </div>
            <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "var(--space-1)" }}>
              {t.remedies.subtitle}
            </p>
          </div>

          {/* Quick status pills */}
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", alignItems: "center" }}>
            <span className="chip" style={{ fontSize: "var(--type-micro)" }}>
              {lang === "ne" ? "लग्न:" : "Lagna:"} <strong style={{ color: "var(--gold-vivid)", marginLeft: "var(--space-0-5)" }}>{report.natal_lagna}</strong>
            </span>
            <span className="chip" style={{ fontSize: "var(--type-micro)" }}>
              {lang === "ne" ? "चन्द्र:" : "Moon:"} <strong style={{ color: "var(--cyan-vivid)", marginLeft: "var(--space-0-5)" }}>{report.natal_moon}</strong>
            </span>
            <span className="chip" style={{ fontSize: "var(--type-micro)" }}>
              {lang === "ne" ? "दशा:" : "Dasha:"} <strong style={{ color: "var(--gold-vivid)", marginLeft: "var(--space-0-5)" }}>{report.active_dasha}</strong>
            </span>
          </div>
        </div>

        {/* Belief-based, optional remedies notice */}
        <div
          role="note"
          style={{
            marginTop: "var(--space-4)",
            padding: "var(--space-2-5) var(--space-3)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            display: "flex",
            alignItems: "flex-start",
            gap: "var(--space-2)",
            fontSize: "var(--type-micro)",
            color: "var(--text-mid)",
            lineHeight: 1.5,
          }}
        >
          <Info size={14} color="var(--gold-vivid)" style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
          <span>
            {lang === "ne"
              ? "यी परम्परागत, कम खर्चिला उपाय हुन्। यी विश्वासमा आधारित र स्वैच्छिक हुन्छन्; चिकित्सा, कानुनी वा वित्तीय सल्लाहको विकल्प होइनन्। कुनै रत्न खरिद गर्नु आवश्यक छैन।"
              : "These are traditional, low-cost remedies. They are belief-based and optional, and they do not replace medical, legal, or financial advice. No gemstone purchase is needed."}
          </span>
        </div>

        {/* Sade Sati: calm, non-alarming note */}
        {isSadeSatiActive && (
          <div
            style={{
              marginTop: "var(--space-3)",
              padding: "var(--space-3) var(--space-4)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-md)",
              display: "flex",
              alignItems: "flex-start",
              gap: "var(--space-3)",
            }}
          >
            <Info size={17} color="var(--gold-vivid)" style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
            <div style={{ fontSize: "var(--type-small)", color: "var(--text-high)", lineHeight: 1.5 }}>
              <strong>{lang === "ne" ? "शनि गोचर (साढेसाती) सक्रिय छ: " : "Saturn transit (Sade Sati) is active: "}</strong>
              <span>{report.sade_sati_status}. </span>
              <span style={{ color: "var(--text-mid)" }}>
                {lang === "ne"
                  ? "यो अवधि धैर्य र अनुशासन सिक्ने समय मानिन्छ। धेरै मानिसले यो गोचर बिना ठूलो कष्ट पार गर्छन्। परम्परागत रूपमा शनिबार दान र सेवा गरिन्छ।"
                  : "This period is traditionally seen as a time for patience and steady effort. Many people pass through it without major hardship. Saturday charity and service are traditional practices."}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Dated Remedy Plan (Phase 7, M6) ── */}
      {(plan || planLoading) && (
        <div className="card" style={{ padding: "var(--space-4) var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-2)" }}>
            <ClipboardList size={17} color="var(--gold-vivid)" aria-hidden="true" />
            <h3 style={{ fontSize: "var(--type-body)", fontWeight: 700, color: "var(--gold-vivid)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {lang === "ne" ? "मितियुक्त उपाय योजना" : "Dated Remedy Plan"}
            </h3>
            {plan && (
              <span className="chip" style={{ fontSize: "var(--type-micro)", marginLeft: "auto" }}>
                {plan.explanation_source === "llm" ? (lang === "ne" ? "AI व्याख्या" : "AI explanation") : (lang === "ne" ? "ढाँचा व्याख्या" : "Template explanation")}
              </span>
            )}
          </div>
          {planLoading && !plan && (
            <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
              {lang === "ne" ? "योजना बनाइँदैछ..." : "Building your dated plan..."}
            </p>
          )}
          {plan && (
            <>
              <p style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                {plan.start_date} to {plan.end_date} ({plan.duration_days} days)
                {plan.active_dasha ? ` · Dasha: ${plan.active_dasha}` : ""}
              </p>
              <div className="markdown-chat-body" style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "var(--space-1)", lineHeight: 1.55 }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {plan.explanation}
                </ReactMarkdown>
              </div>
              {plan.steps.length === 0 ? (
                <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "var(--space-2)" }}>
                  {plan.message}
                </p>
              ) : (
                <div style={{ display: "grid", gap: "var(--space-2)", marginTop: "var(--space-3)" }}>
                  {plan.steps.map((s) => (
                    <div key={s.planet} style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)", fontSize: "var(--type-small)" }}>
                      <strong style={{ color: "var(--gold-vivid)" }}>{s.planet}</strong>
                                <span style={{ color: "var(--text-mid)" }}> · {s.action}</span>
                      <span style={{ display: "block", color: "var(--text-mid)", marginTop: "2px" }}>
                        {lang === "ne" ? "सेवा:" : "Seva:"} {s.seva} · {s.frequency} · {s.start_date} {lang === "ne" ? "देखि" : "to"} {s.end_date}
                      </span>
                      <span style={{ display: "block", color: "var(--text-muted)", marginTop: "2px" }}>
                        {lang === "ne" ? "बच्नुपर्ने:" : "Avoid:"} {s.savdhani}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Lal Kitab Traditional Guidance Card ── */}
      <div
        className="card"
        style={{
          padding: "var(--space-4) var(--space-5)",
          background: "linear-gradient(135deg, var(--gold-dim) 0%, var(--bg-card) 100%)",
          border: "1px solid var(--gold-border)",
        }}
      >
        <div
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
          onClick={() => setShowPrecautions(!showPrecautions)}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <Flame size={17} color="var(--gold-vivid)" />
            <h3 style={{ fontSize: "var(--type-body)", fontWeight: 700, color: "var(--gold-vivid)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {lang === "ne" ? "परम्परागत निर्देशन" : "Traditional guidance"}
            </h3>
          </div>
          <button type="button" className="chip" style={{ fontSize: "var(--type-micro)" }}>
            {showPrecautions ? t.remedies.collapse : t.remedies.showRules}
          </button>
        </div>

        {showPrecautions && (
          <div style={{ marginTop: "var(--space-3)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(var(--size-xl), 1fr))", gap: "var(--space-3)", fontSize: "var(--type-micro)" }}>
            <div style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
              <strong style={{ color: "var(--gold-vivid)", display: "block", marginBottom: "var(--space-0-5)" }}>
                {lang === "ne" ? "दिनको उज्यालोमा गर्नुहोस्" : "Do remedies in daylight"}
              </strong>
              <span style={{ color: "var(--text-mid)" }}>
                {lang === "ne"
                  ? "परम्परागत लाल किताब उपाय सूर्योदयदेखि सूर्यास्तसम्म गरिन्छ। राति नगर्नुहोस्।"
                  : "Traditional Lal Kitab remedies are done between sunrise and sunset. Skip them at night."}
              </span>
            </div>
            <div style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
              <strong style={{ color: "var(--gold-vivid)", display: "block", marginBottom: "var(--space-0-5)" }}>
                {lang === "ne" ? "एक पटकमा एक उपाय, ४३ दिन" : "One practice at a time, 43 days"}
              </strong>
              <span style={{ color: "var(--text-mid)" }}>
                {lang === "ne"
                  ? "एक पटकमा एउटै ग्रहको एउटै उपाय ४०–४३ दिन निरन्तर गर्नुहोस्। छुटेमा फेरि पहिलो दिनबाट सुरु गर्नुहोस्।"
                  : "Choose one planet and one remedy at a time for 40–43 consecutive days. If you miss a day, start again from day one."}
              </span>
            </div>
            <div style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
              <strong style={{ color: "var(--gold-vivid)", display: "block", marginBottom: "var(--space-0-5)" }}>
                {lang === "ne" ? "पहिले नै बलियो ग्रहलाई बलियो नबनाउनुहोस्" : "Do not strengthen an already strong planet"}
              </strong>
              <span style={{ color: "var(--text-mid)" }}>
                {lang === "ne"
                  ? "स्वराशि वा उच्च राशिमा रहेको ग्रहका लागि रत्न वा बल बढाउने उपाय नगर्नुहोस्; मन्त्र, दान र सेवा पर्याप्त हुन्छन्।"
                  : "Skip gemstones and strength-building practices for planets in their own or exalted sign. Mantra, charity and service are enough."}
              </span>
            </div>
            <div style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
              <strong style={{ color: "var(--gold-vivid)", display: "block", marginBottom: "var(--space-0-5)" }}>
                {lang === "ne" ? "घर सफा राख्नुहोस्" : "Keep the home clean"}
              </strong>
              <span style={{ color: "var(--text-mid)" }}>
                {lang === "ne"
                  ? "छानामाथि वा भर्याङमुनि बिग्रेका विद्युतीय सामान, जलेका बल्ब, खिया लागेका फलाम वा भाँचिएका फर्निचर नराख्नुहोस्।"
                  : "Do not keep broken electrical items, fused bulbs, rusted iron or broken furniture on the roof or under stairs."}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Filter Switcher ── */}
      <div style={{ display: "flex", gap: "var(--space-2)", overflowX: "auto", paddingBottom: "var(--space-0-5)", scrollbarWidth: "thin" }}>
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`chip${filter === "all" ? " active" : ""}`}
          style={{ fontSize: "var(--type-micro)" }}
        >
          {`${t.remedies.filterAll} (${num(report.total_afflictions)})`}
        </button>
        <button
          type="button"
          onClick={() => setFilter("high")}
          className={`chip${filter === "high" ? " active" : ""}`}
          style={{ fontSize: "var(--type-micro)" }}
        >
          {`${t.remedies.filterHigh} (${num(highSeverityCount)})`}
        </button>
        <button
          type="button"
          onClick={() => setFilter("moderate")}
          className={`chip${filter === "moderate" ? " active" : ""}`}
          style={{ fontSize: "var(--type-micro)" }}
        >
          {`${t.remedies.filterModerate} (${num(modSeverityCount)})`}
        </button>
      </div>

      {/* ── Afflicted Planets Lal Kitab Upaya Cards ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        {filteredPlanets.map((p) => {
          const isHigh = p.severity === "High";
          const isMod = p.severity === "Moderate";

          return (
            <div
              key={p.planet}
              className="card"
              style={{
                padding: "var(--space-5)",
                borderLeft: `4px solid ${isHigh ? "var(--rose)" : isMod ? "var(--amber)" : "var(--cyan-vivid)"}`,
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-4)",
              }}
            >
              {/* Card Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "var(--space-3)" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                    <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--gold-vivid)" }}>
                      {lang === "ne" ? (t.planets.names[p.planet as keyof typeof t.planets.names] || p.planet) : p.planet} {lang === "ne" ? `भाव ${num(p.house)} मा` : `in House ${p.house}`} ({lang === "ne" ? (t.zodiac.signs[p.sign as keyof typeof t.zodiac.signs] || p.sign) : p.sign})
                    </h3>
                    <span
                      style={{
                        fontSize: "var(--type-micro)",
                        padding: "var(--space-1) var(--space-2)",
                        borderRadius: "var(--radius-sm)",
                        fontWeight: 700,
                        background: isHigh ? "var(--rose-dim)" : isMod ? "var(--amber-dim)" : "var(--cyan-dim)",
                        color: isHigh ? "var(--rose)" : isMod ? "var(--amber)" : "var(--cyan-vivid)",
                        border: `1px solid ${isHigh ? "var(--rose)" : isMod ? "var(--amber)" : "var(--cyan-vivid)"}`,
                      }}
                    >
                      {isHigh ? (lang === "ne" ? "उच्च प्राथमिकता" : "High priority") : isMod ? (lang === "ne" ? "मध्यम" : "Moderate") : (lang === "ne" ? "सामान्य" : "Low priority")}
                    </span>
                    <span className="chip" style={{ fontSize: "var(--type-micro)", padding: "0 var(--space-2)" }}>
                      {lang === "ne" ? "स्थिति:" : "Dignity:"} {p.dignity}
                    </span>
                  </div>

                  {/* Affliction reasons */}
                  <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", marginTop: "var(--space-2)" }}>
                    {p.affliction_reasons.map((r, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: "var(--type-micro)",
                          color: "var(--text-mid)",
                          background: "var(--bg-subtle)",
                          padding: "var(--space-0) var(--space-2)",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        • {r}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Consultation trigger button */}
                <button
                  type="button"
                  onClick={() => {
                    const prompt = `Explain the authentic Lal Kitab Upayas and strict precautions (savdhanis) for my afflicted ${p.planet} in House ${p.house} (${p.sign}) based on classical Lal Kitab.`;
                    if (onConsultClick) {
                      onConsultClick(prompt);
                    } else if (typeof window !== "undefined") {
                      window.location.hash = "#consult";
                    }
                  }}
                  className="chip active"
                  style={{ fontSize: "var(--type-micro)", flexShrink: 0 }}
                >
                  <MessageSquare size={12} color="var(--gold-vivid)" aria-hidden="true" />
                  <span>{lang === "ne" ? `${t.planets.names[p.planet as keyof typeof t.planets.names] || p.planet} बारे AI परामर्श` : `Consult AI on ${p.planet} Upaya`}</span>
                </button>
              </div>

              {/* ── Lal Kitab 4-Pillar Remedial Architecture ── */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "var(--space-3)",
                }}
              >
                {/* 1. Practical Household Remedy (Gharelu Upaya) */}
                <div
                  style={{
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-3) var(--space-4)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-1-5)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                    <ShieldCheck size={16} color="var(--gold-vivid)" />
                    <span style={{ fontSize: "var(--type-micro)", fontWeight: 700, color: "var(--gold-vivid)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {t.remedies.householdRemedy}
                    </span>
                  </div>
                  <p style={{ fontSize: "var(--type-small)", color: "var(--text-high)", lineHeight: 1.5, margin: 0, fontWeight: 500 }}>
                    {p.lal_kitab.household_remedy}
                  </p>
                </div>

                {/* 2. Symbolic Action (Jal Pravah / Earth) */}
                <div
                  style={{
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-3) var(--space-4)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-1-5)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                    <Compass size={16} color="var(--cyan-vivid)" />
                    <span style={{ fontSize: "var(--type-micro)", fontWeight: 700, color: "var(--cyan-vivid)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {t.remedies.symbolicAction}
                    </span>
                  </div>
                  <p style={{ fontSize: "var(--type-small)", color: "var(--text-high)", lineHeight: 1.5, margin: 0 }}>
                    {p.lal_kitab.symbolic_action}
                  </p>
                </div>

                {/* 3. Creature & Animal Service (Jeev Seva) */}
                <div
                  style={{
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-3) var(--space-4)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-1-5)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                    <Flame size={16} color="var(--emerald)" />
                    <span style={{ fontSize: "var(--type-micro)", fontWeight: 700, color: "var(--emerald)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {t.remedies.creatureService}
                    </span>
                  </div>
                  <p style={{ fontSize: "var(--type-small)", color: "var(--emerald)", lineHeight: 1.5, margin: 0, fontWeight: 500 }}>
                    {p.lal_kitab.creature_service}
                  </p>
                </div>
              </div>

              {/* 4. Traditional cautions (Savdhanis): neutral, non-alarming */}
              <div
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "var(--space-3) var(--space-4)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1-5)" }}>
                  <Info size={15} color="var(--gold-vivid)" />
                  <strong style={{ fontSize: "var(--type-small)", color: "var(--text-high)", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                    {lang === "ne" ? "परम्परागत ध्यान" : "Traditional cautions"}
                  </strong>
                </div>
                <ul style={{ paddingLeft: "var(--space-4)", margin: 0, fontSize: "var(--type-small)", color: "var(--text-high)", lineHeight: 1.5 }}>
                  {p.lal_kitab.forbidden_actions.map((act, aIdx) => (
                    <li key={aIdx} style={{ marginBottom: "var(--space-0-5)" }}>
                      {act}
                    </li>
                  ))}
                </ul>
              </div>

              {/* 5. Daytime & 43-Day Execution Rule Tag */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)", borderTop: "1px solid var(--border-subtle)", paddingTop: "var(--space-2)" }}>
                <span className="chip" style={{ fontSize: "var(--type-micro)", color: "var(--gold-vivid)", background: "var(--gold-dim)", borderColor: "var(--gold-border)" }}>
                  {t.remedies.daytimeTag}
                </span>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-low)" }}>
                  {lang === "ne" ? "परम्परागत रूपमा ४३ दिनसम्म गरिन्छ" : "Traditionally observed for 43 consecutive days"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
