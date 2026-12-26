"use client";

import React, { useEffect, useState } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import {
  Heart,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { BirthDataInput, CompatibilityReport, PlaceResult, getBirthKey } from "@/lib/types";
import { fetchCompatibility, fetchCompatibilityExplain, fetchSavedCharts, type CompatibilityExplanation, type SavedChartItem } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { en } from "@/lib/i18n/dictionaries/en";
import { placeFromBirthData } from "@/lib/place";
import { PlacePicker } from "@/components/PlacePicker";

interface Props {
  defaultBride?: BirthDataInput;
  defaultGroom?: BirthDataInput;
}

interface MilanPersonForm {
  name: string;
  date: string;
  time: string;
  place: PlaceResult | null;
}

function toPersonForm(data?: BirthDataInput): MilanPersonForm {
  const place = placeFromBirthData(data);
  if (!data || !place) return { name: "", date: "", time: "", place: null };
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    name: "",
    date: `${data.year}-${pad(data.month)}-${pad(data.day)}`,
    time: `${pad(data.hour)}:${pad(data.minute)}`,
    place,
  };
}

function toPersonBirthData(form: MilanPersonForm): BirthDataInput | null {
  if (!form.place || !form.date || !form.time) return null;
  const [year, month, day] = form.date.split("-").map(Number);
  const [hour, minute] = form.time.split(":").map(Number);
  if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) return null;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second: 0,
    latitude: form.place.latitude,
    longitude: form.place.longitude,
    timezone: form.place.timezone,
    place_name: form.place.name,
    ayanamsa: "jhora_lahiri",
    house_system: "WholeSign",
  };
}

const KOOTA_NAMES_NE: Record<string, string> = {
  varna: "वर्ण",
  vashya: "वश्य",
  tara: "तारा",
  yoni: "योनी",
  "graha maitri": "ग्रह मैत्री",
  graha_maitri: "ग्रह मैत्री",
  gana: "गण",
  bhakoot: "भकूट",
  nadi: "नाडी",
  "mahendra kuta": "महेन्द्र कूट",
  mahendra: "महेन्द्र कूट",
  "stree deergha": "स्त्री दीर्घ",
  stree_deergha: "स्त्री दीर्घ",
  rajju: "रज्जु",
  vedha: "वेध",
};

export const CompatibilityView: React.FC<Props> = ({ defaultBride, defaultGroom }) => {
  const { t, lang, num } = useLanguage();
  const { user } = useAuth();
  const isNe = lang === "ne";

  const [savedProfiles, setSavedProfiles] = useState<Array<{ id: string; label: string; birth: BirthDataInput }>>([]);
  useEffect(() => {
    const recent: Array<{ id: string; label: string; birth: BirthDataInput }> = [];
    try {
      const raw = localStorage.getItem("nakshatra_recent_charts");
      if (raw) {
        const parsed: BirthDataInput[] = JSON.parse(raw);
        for (const b of parsed) {
          if (b && b.year && b.timezone) {
            const placeShort = b.place_name ? b.place_name.split(",")[0] : `${b.latitude.toFixed(1)}, ${b.longitude.toFixed(1)}`;
            recent.push({
              id: `recent:${getBirthKey(b)}`,
              label: `${placeShort} (${b.year}-${String(b.month).padStart(2, "0")}-${String(b.day).padStart(2, "0")})`,
              birth: b,
            });
          }
        }
      }
    } catch {}
    if (!user) {
      setSavedProfiles(recent);
      return;
    }
    fetchSavedCharts()
      .then((items: SavedChartItem[]) => {
        const acct = items.map((c) => ({
          id: `saved:${c.id}`,
          label: `${c.label} (${c.birth.year}-${String(c.birth.month).padStart(2, "0")}-${String(c.birth.day).padStart(2, "0")})`,
          birth: c.birth,
        }));
        setSavedProfiles([...acct, ...recent]);
      })
      .catch(() => setSavedProfiles(recent));
  }, [user]);
  const nakLabel = (name: string) => {
    if (!isNe) return name;
    const idx = en.nakshatras.names.indexOf(name);
    return (idx >= 0 ? t.nakshatras.names[idx] : undefined) || name;
  };
  const L = (en: string, ne: string) => (isNe ? ne : en);

  // No random or default people: each side starts empty unless the active
  // chart supplies a real birth profile.
  const [bride, setBride] = useState<MilanPersonForm>(() => toPersonForm(defaultBride));
  const [groom, setGroom] = useState<MilanPersonForm>(() => toPersonForm(defaultGroom));
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<CompatibilityReport | null>(null);
  const [copied, setCopied] = useState(false);
  const [showExtended, setShowExtended] = useState(false);
  const [explanation, setExplanation] = useState<CompatibilityExplanation | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);
  const [explanationError, setExplanationError] = useState(false);

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const brideData = toPersonBirthData(bride);
    const groomData = toPersonBirthData(groom);
    if (!brideData || !groomData) {
      setFormError(
        L(
          "Enter the birth date, birth time and a birthplace chosen from the search list for both people.",
          "दुवै जनाको जन्म मिति, जन्म समय र खोज सूचीबाट छानिएको जन्म स्थान भर्नुहोस्।"
        )
      );
      return;
    }
    const brideName = bride.name.trim() || L("Bride", "वधू");
    const groomName = groom.name.trim() || L("Groom", "वर");
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCompatibility(brideData, groomData, brideName, groomName);
      setReport(res);
      setExplanation(null);
      setExplanationError(false);
      setExplanationLoading(true);
      fetchCompatibilityExplain(brideData, groomData, brideName, groomName)
        .then((exp) => {
          setExplanation(exp);
          setExplanationError(false);
        })
        .catch(() => {
          setExplanation(null);
          setExplanationError(true);
        })
        .finally(() => setExplanationLoading(false));
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const renderPersonFields = (
    prefix: "bride" | "groom",
    person: MilanPersonForm,
    setPerson: React.Dispatch<React.SetStateAction<MilanPersonForm>>,
  ) => (
    <div className="milan-person-grid">
      {savedProfiles.length > 0 && (
        <div className="milan-field-full">
          <label htmlFor={`${prefix}-profile-picker`}>
            {L("Load saved / recent profile", "सुरक्षित / हालको विवरण छान्नुहोस्")}
          </label>
          <select
            id={`${prefix}-profile-picker`}
            defaultValue=""
            onChange={(e) => {
              const found = savedProfiles.find((p) => p.id === e.target.value);
              if (found) {
                const next = toPersonForm(found.birth);
                setPerson({
                  ...next,
                  name: found.id.startsWith("saved:") ? found.label.split(" (")[0] : person.name,
                });
              }
            }}
            style={{ width: "100%" }}
          >
            <option value="">{L("-- Select a profile --", "-- विवरण छान्नुहोस् --")}</option>
            {savedProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="milan-field-full">
        <label htmlFor={`${prefix}-name`}>{L("Name (optional)", "नाम (वैकल्पिक)")}</label>
        <input
          id={`${prefix}-name`}
          type="text"
          value={person.name}
          onChange={(e) => setPerson((p) => ({ ...p, name: e.target.value }))}
          placeholder={prefix === "bride" ? L("Bride's name", "वधूको नाम") : L("Groom's name", "वरको नाम")}
          style={{ width: "100%" }}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-date`}>{t.birthForm.dob}</label>
        <input
          id={`${prefix}-date`}
          type="date"
          value={person.date}
          onChange={(e) => setPerson((p) => ({ ...p, date: e.target.value }))}
          style={{ width: "100%" }}
        />
      </div>
      <div>
        <label htmlFor={`${prefix}-time`}>{t.birthForm.tob}</label>
        <input
          id={`${prefix}-time`}
          type="time"
          value={person.time}
          onChange={(e) => setPerson((p) => ({ ...p, time: e.target.value }))}
          style={{ width: "100%" }}
        />
      </div>
      <div className="milan-field-full">
        <PlacePicker
          inputId={`${prefix}-place`}
          value={person.place}
          onChange={(place) => setPerson((p) => ({ ...p, place }))}
          label={t.birthForm.place}
          placeholder={t.birthForm.placeSearchPlaceholder}
          lang={lang}
          compact
        />
      </div>
    </div>
  );

  const handleCopy = () => {
    if (!report) return;
    const txt = `
VEDIC ASHTAKOOTA MATCH REPORT: ${report.bride_name} & ${report.groom_name}
Score: ${report.ashtakoota.total_score} / 36 (${report.ashtakoota.percentage}%) - ${report.ashtakoota.verdict}
Kuja Dosha: ${report.kuja_dosha.verdict}
Recommendation: ${report.recommendation}
    `.trim();
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      {/* Header Banner */}
      <div className="card" style={{ padding: "var(--space-6) var(--space-6)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "var(--space-2)" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "var(--radius-md)",
              background: "linear-gradient(135deg, var(--gold-vivid) 0%, var(--rose) 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Heart size={20} color="#ffffff" aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: "var(--type-title)", fontWeight: 700, color: "var(--text-high)" }}>
            {t.compatibility.title}
          </h2>
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: "var(--type-small)", maxWidth: "860px", lineHeight: 1.5 }}>
          {t.compatibility.subtitle}
        </p>
      </div>

      {/* Input Form Cards */}
      <form onSubmit={handleCalculate} style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }} noValidate>
        {formError && (
          <div
            role="alert"
            style={{
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--rose)",
              color: "var(--rose)",
              fontSize: "var(--type-small)",
              lineHeight: 1.5,
            }}
          >
            {formError}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: "var(--space-5)" }}>
          {/* Bride Card */}
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h3 style={{ fontSize: "var(--type-heading)", color: "var(--rose)", fontWeight: 700, marginBottom: "var(--space-3-5)" }}>
              {t.compatibility.bride}
            </h3>
            {renderPersonFields("bride", bride, setBride)}
          </div>

          {/* Groom Card */}
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h3 style={{ fontSize: "var(--type-heading)", color: "var(--cyan-vivid)", fontWeight: 700, marginBottom: "var(--space-3-5)" }}>
              {t.compatibility.groom}
            </h3>
            {renderPersonFields("groom", groom, setGroom)}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary"
          style={{
            padding: "var(--space-3-5) var(--space-6)",
            fontSize: "var(--type-data)",
            fontWeight: 700,
            cursor: loading ? "wait" : "pointer",
            borderRadius: "var(--radius-md)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "var(--space-2-5)",
          }}
        >
          <Heart size={18} aria-hidden="true" />
          {loading ? L("Calculating match...", "मिलान गणना हुँदैछ...") : L("Calculate Ashtakoota match", "अष्टकूट गुण मिलान गणना गर्नुहोस्")}
        </button>
      </form>

      {/* Empty state: what the report will contain once both charts are
          cast. No score is shown or implied before calculation. */}
      {!report && !loading && !error && (
        <div className="card" style={{ padding: "var(--space-5)" }}>
          <h3 style={{ fontSize: "var(--type-body)", fontWeight: 700, color: "var(--gold-vivid)", marginBottom: "var(--space-2)" }}>
            {t.compatibility.emptyTitle}
          </h3>
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.6, marginBottom: "var(--space-3)" }}>
            {t.compatibility.emptyDesc}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--space-2)" }}>
            {Object.values(t.compatibility.kootas).map((label) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                <Heart size={12} color="var(--gold-vivid)" aria-hidden="true" />
                {label}
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "var(--type-small)", color: "var(--text-high)" }}>
              <Heart size={12} color="var(--gold-vivid)" aria-hidden="true" />
              {t.compatibility.manglikCheck}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "var(--type-small)", color: "var(--text-high)" }}>
              <Heart size={12} color="var(--gold-vivid)" aria-hidden="true" />
              {t.compatibility.verdictTitle}
            </div>
          </div>
        </div>
      )}

      {error && (
        <ErrorRetryState
          message={error}
          onRetry={() => void handleCalculate({ preventDefault: () => {} } as React.FormEvent)}
        />
      )}

      {/* Results Dashboard */}
      {report && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
          {/* Main Score Banner */}
          <div
            className="card"
            style={{
              padding: "var(--space-6) var(--space-6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "var(--space-5)",
              border: `1px solid ${
                report.ashtakoota.verdict === "Uttama"
                  ? "rgba(229, 185, 76, 0.6)"
                  : report.ashtakoota.verdict === "Madhyama"
                  ? "rgba(56, 189, 248, 0.6)"
                  : "rgba(244, 63, 94, 0.6)"
              }`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
              <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={`${report.ashtakoota.percentage}%`}>
                <circle cx="44" cy="44" r="38" fill="none" stroke="var(--border-subtle)" strokeWidth="7" />
                <circle
                  className="score-arc"
                  cx="44"
                  cy="44"
                  r="38"
                  fill="none"
                  pathLength={100}
                  strokeDasharray={`${report.ashtakoota.percentage} 100`}
                  strokeLinecap="round"
                  strokeWidth="7"
                  transform="rotate(-90 44 44)"
                  style={
                    {
                      "--score-pct": report.ashtakoota.percentage,
                      stroke:
                        report.ashtakoota.verdict === "Uttama"
                          ? "var(--gold-vivid)"
                          : report.ashtakoota.verdict === "Madhyama"
                            ? "var(--cyan-vivid)"
                            : "var(--rose)",
                    } as React.CSSProperties
                  }
                />
                <text
                  x="44"
                  y="49"
                  textAnchor="middle"
                  fontSize="17"
                  fontWeight="800"
                  fill="var(--text-high)"
                  fontFamily="var(--font-mono)"
                >
                  {num(Math.round(report.ashtakoota.percentage))}%
                </text>
              </svg>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "var(--space-1-5)" }}>
                <span
                  style={{
                    fontSize: "var(--type-display)",
                    fontWeight: 900,
                    color:
                      report.ashtakoota.verdict === "Uttama"
                        ? "var(--gold-vivid)"
                        : report.ashtakoota.verdict === "Madhyama"
                        ? "var(--cyan-vivid)"
                        : "var(--rose)",
                  }}
                >
                  {num(report.ashtakoota.total_score)}
                </span>
                <span style={{ fontSize: "var(--type-section)", color: "var(--text-muted)", fontWeight: 600 }}>
                  / {num(36.0)} {lang === "ne" ? "गुण" : "Gunas"}
                </span>
                <span
                  className={`badge ${
                    report.ashtakoota.verdict === "Uttama"
                      ? "badge-gold"
                      : report.ashtakoota.verdict === "Madhyama"
                      ? "badge-cyan"
                      : "badge-rose"
                  }`}
                  style={{ fontSize: "var(--type-small)", padding: "var(--space-1) var(--space-3)" }}
                >
                  {lang === "ne"
                    ? (report.ashtakoota.verdict === "Uttama" ? "उत्तम" : report.ashtakoota.verdict === "Madhyama" ? "मध्यम" : "अधम")
                    : report.ashtakoota.verdict} ({num(report.ashtakoota.percentage)}%)
                </span>
              </div>
              <p style={{ color: "var(--text-bright)", fontSize: "var(--type-data)", fontWeight: 500 }}>
                {report.ashtakoota.summary}
              </p>
            </div>
            </div>

            <div style={{ display: "flex", gap: "var(--space-2-5)" }}>
              <button
                type="button"
                onClick={handleCopy}
                className="btn-secondary"
                style={{ fontSize: "var(--type-small)" }}
              >
                <Copy size={14} aria-hidden="true" />
                {copied ? (lang === "ne" ? "कपी भयो!" : "Copied!") : (lang === "ne" ? "विवरण कपी" : "Copy Report")}
              </button>
              {copied && (
                <span role="status" className="sr-only">
                  {lang === "ne" ? "विवरण कपी भयो" : "Report copied to clipboard"}
                </span>
              )}
            </div>
          </div>

          {/* ── AI Explanation (Phase 7, M8) ── */}
          {(explanation || explanationLoading || explanationError) && (
            <div className="card" style={{ padding: "var(--space-5)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-2)" }}>
                <BookOpen size={17} color="var(--gold-vivid)" aria-hidden="true" />
                <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-bright)" }}>
                  {lang === "ne" ? "यो मिलानको अर्थ" : "What this match means"}
                </h3>
                {explanation && (
                  <span className="chip" style={{ fontSize: "var(--type-micro)", marginLeft: "auto" }}>
                    {explanation.explanation_source === "llm" ? L("AI explanation", "AI व्याख्या") : L("Template explanation", "ढाँचा व्याख्या")}
                  </span>
                )}
              </div>
              {explanationLoading && !explanation && (
                <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
                  {lang === "ne" ? "व्याख्या तयार हुँदैछ..." : "Writing the explanation..."}
                </p>
              )}
              {explanationError && !explanation && !explanationLoading && (
                <p role="status" style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
                  {lang === "ne"
                    ? "AI व्याख्या अहिले उपलब्ध छैन। माथिको अंक गणना इन्जिनबाट आएको हो।"
                    : "The AI explanation is unavailable right now. The score above comes from the calculation engine."}
                </p>
              )}
              {explanation && (
                <>
                  <p style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>{explanation.ai_explanation}</p>
                  <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "var(--space-2)" }}>{explanation.summary}</p>
                </>
              )}
            </div>
          )}

          {/* Couple Moon Sign / Nakshatra Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "var(--space-4-5)" }}>
            <div className="card" style={{ padding: "var(--space-4-5)" }}>
              <h4 style={{ color: "var(--rose)", fontSize: "var(--type-data)", fontWeight: 700, marginBottom: "var(--space-2)" }}>
                {report.bride_name} ({t.compatibility.bride})
              </h4>
              <p style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                {lang === "ne" ? "चन्द्र राशि:" : "Moon in"} <strong>{lang === "ne" ? (t.zodiac.signs[report.bride_moon_sign as keyof typeof t.zodiac.signs] || report.bride_moon_sign) : report.bride_moon_sign}</strong> | {lang === "ne" ? "नक्षत्र:" : "Nakshatra:"} <strong>{nakLabel(report.bride_nakshatra)}</strong> ({lang === "ne" ? "पाद" : "Pada"} {num(report.bride_pada)})
              </p>
            </div>

            <div className="card" style={{ padding: "var(--space-4-5)" }}>
              <h4 style={{ color: "var(--cyan-vivid)", fontSize: "var(--type-data)", fontWeight: 700, marginBottom: "var(--space-2)" }}>
                {report.groom_name} ({t.compatibility.groom})
              </h4>
              <p style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                {lang === "ne" ? "चन्द्र राशि:" : "Moon in"} <strong>{lang === "ne" ? (t.zodiac.signs[report.groom_moon_sign as keyof typeof t.zodiac.signs] || report.groom_moon_sign) : report.groom_moon_sign}</strong> | {lang === "ne" ? "नक्षत्र:" : "Nakshatra:"} <strong>{nakLabel(report.groom_nakshatra)}</strong> ({lang === "ne" ? "पाद" : "Pada"} {num(report.groom_pada)})
              </p>
            </div>
          </div>

          {/* 8 Ashtakoota Breakdown Table */}
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, marginBottom: "var(--space-4)", color: "var(--text-bright)" }}>
              {t.compatibility.ashtakootaMilan}
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--type-small)" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", textAlign: "left", color: "var(--text-muted)" }}>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "कूट" : "Koota"}</th>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "प्राप्ताङ्क" : "Points"}</th>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "वधू मान" : "Bride Value"}</th>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "वर मान" : "Groom Value"}</th>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "स्थिति" : "Status"}</th>
                    <th style={{ padding: "var(--space-2-5) var(--space-3)" }}>{lang === "ne" ? "व्याख्या" : "Analysis"}</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    report.ashtakoota.varna,
                    report.ashtakoota.vashya,
                    report.ashtakoota.tara,
                    report.ashtakoota.yoni,
                    report.ashtakoota.graha_maitri,
                    report.ashtakoota.gana,
                    report.ashtakoota.bhakoot,
                    report.ashtakoota.nadi,
                  ].map((k) => (
                    <tr key={k.name} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "var(--space-3)", fontWeight: 600, color: "var(--text-bright)" }}>
                        {isNe ? KOOTA_NAMES_NE[k.name.toLowerCase()] || k.name : k.name}
                      </td>
                      <td style={{ padding: "var(--space-3)" }}>
                        <span style={{ fontWeight: 700, color: k.obtained_score > 0 ? "var(--gold-vivid)" : "var(--rose)" }}>
                          {num(k.obtained_score)}
                        </span>
                        <span style={{ color: "var(--text-dim)", fontSize: "var(--type-micro)" }}> / {num(k.max_score)}</span>
                      </td>
                      <td style={{ padding: "var(--space-3)", color: "var(--rose)", fontWeight: 500 }}>{k.bride_val}</td>
                      <td style={{ padding: "var(--space-3)", color: "var(--cyan-vivid)", fontWeight: 500 }}>{k.groom_val}</td>
                      <td style={{ padding: "var(--space-3)" }}>
                        {k.is_favorable ? (
                          <span className="badge badge-emerald" style={{ gap: "var(--space-1)" }}>
                            <CheckCircle2 size={12} /> {lang === "ne" ? "शुभ (पास)" : "Pass"}
                          </span>
                        ) : k.cancelled ? (
                          <span className="badge badge-gold" style={{ gap: "var(--space-1)" }}>
                            <ShieldCheck size={12} /> {lang === "ne" ? "दोष परिहार" : "Cancelled"}
                          </span>
                        ) : (
                          <span className="badge badge-rose" style={{ gap: "var(--space-1)" }}>
                            <XCircle size={12} /> {lang === "ne" ? "दोषयुक्त" : "Afflicted"}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "var(--space-3)", color: "var(--text-muted)", fontSize: "var(--type-micro)" }}>{k.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kuja Dosha (Manglik) Analysis */}
          <div className="card" style={{ padding: "var(--space-6)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-3-5)" }}>
              <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-bright)", display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <ShieldCheck size={18} color="var(--gold-vivid)" />
                <span>{t.compatibility.manglikCheck}</span>
              </h3>
              <span
                className={`badge ${
                  report.kuja_dosha.is_compatible ? "badge-emerald" : "badge-rose"
                }`}
                style={{ fontSize: "var(--type-small)", padding: "var(--space-1) var(--space-3)" }}
              >
                {report.kuja_dosha.verdict}
              </span>
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "var(--type-small)", marginBottom: "var(--space-4)" }}>
              {report.kuja_dosha.notes}
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "var(--space-4)" }}>
              <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "var(--rose-dim)", border: "1px solid var(--border-subtle)" }}>
                <div style={{ fontWeight: 600, color: "var(--rose)", marginBottom: "var(--space-1)" }}>
                  {lang === "ne" ? "वधू माङ्गलिक विचार" : "Bride Kuja Dosha"}
                </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {lang === "ne" ? "तीव्रता:" : "Severity:"} <strong>{report.kuja_dosha.bride.severity}</strong> ({lang === "ne" ? "परिहार:" : "Cancelled:"} {report.kuja_dosha.bride.is_cancelled ? (lang === "ne" ? "भएको" : "Yes") : (lang === "ne" ? "नभएको" : "No")})
                </div>
                {report.kuja_dosha.bride.cancellations.length > 0 && (
                  <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-1-5)" }}>
                    {lang === "ne" ? "परिहार सूत्र:" : "Cancellations:"} {report.kuja_dosha.bride.cancellations.join(", ")}
                  </div>
                )}
              </div>

              <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "var(--cyan-dim)", border: "1px solid var(--cyan-border)" }}>
                <div style={{ fontWeight: 600, color: "var(--cyan-vivid)", marginBottom: "var(--space-1)" }}>
                  {lang === "ne" ? "वर माङ्गलिक विचार" : "Groom Kuja Dosha"}
                </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {lang === "ne" ? "तीव्रता:" : "Severity:"} <strong>{report.kuja_dosha.groom.severity}</strong> ({lang === "ne" ? "परिहार:" : "Cancelled:"} {report.kuja_dosha.groom.is_cancelled ? (lang === "ne" ? "भएको" : "Yes") : (lang === "ne" ? "नभएको" : "No")})
                </div>
                {report.kuja_dosha.groom.cancellations.length > 0 && (
                  <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-1-5)" }}>
                    {lang === "ne" ? "परिहार सूत्र:" : "Cancellations:"} {report.kuja_dosha.groom.cancellations.join(", ")}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Extended Kutas (Collapsible) */}
          <div className="card" style={{ padding: "var(--space-4-5)" }}>
            <button
              type="button"
              onClick={() => setShowExtended(!showExtended)}
              aria-expanded={showExtended}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                color: "var(--text-bright)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "var(--type-data)",
              }}
            >
              <span>{lang === "ne" ? "थप शास्त्रीय कूटहरू (महेन्द्र, स्त्री दीर्घ, रज्जु, वेध)" : "Extended Classical Kutas (Mahendra, Stree Deergha, Rajju, Vedha)"}</span>
              {showExtended ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
            </button>

            {showExtended && (
              <div style={{ marginTop: "var(--space-4)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--space-3)" }}>
                {[
                  report.extended_kutas.mahendra,
                  report.extended_kutas.stree_deergha,
                  report.extended_kutas.rajju,
                  report.extended_kutas.vedha,
                ].map((k) => (
                  <div
                    key={k.name}
                    style={{
                      padding: "var(--space-3)",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-1-5)" }}>
                      <span style={{ fontWeight: 600, color: "var(--text-bright)" }}>
                        {isNe ? KOOTA_NAMES_NE[k.name.toLowerCase()] || k.name : k.name}
                      </span>
                      {k.is_favorable ? (
                        <CheckCircle2 size={14} color="var(--emerald)" />
                      ) : (
                        <AlertTriangle size={14} color="var(--rose)" />
                      )}
                    </div>
                    <p style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)" }}>{k.notes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Final Verdict Banner */}
          <div
            className="card"
            style={{
              padding: "var(--space-5) var(--space-6)",
              background: "var(--gold-dim)",
              border: "1px solid var(--gold-border)",
              display: "flex",
              alignItems: "center",
              gap: "var(--space-3-5)",
            }}
          >
            <Heart size={24} color="var(--gold-vivid)" aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 700, color: "var(--gold-vivid)", fontSize: "var(--type-body)", marginBottom: "var(--space-0-5)" }}>
                {t.compatibility.verdictTitle}
              </div>
              <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                {report.recommendation}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
