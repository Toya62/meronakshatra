"use client";

import React, { useState, useEffect } from "react";
import {
  Sun,
  Calendar,
  Briefcase,
  Plane,
  Home,
  Heart,
  DollarSign,
  Activity,
} from "lucide-react";
import { BirthDataInput, MuhurthaReport, PlaceResult } from "@/lib/types";
import { fetchMuhurtha, fetchMuhurthaFinder, type MuhurthaFinderResult } from "@/lib/api";
import { placeFromParts } from "@/lib/place";
import { PlacePicker } from "@/components/PlacePicker";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  defaultLat?: number;
  defaultLon?: number;
  defaultTz?: string;
  defaultPlaceName?: string;
  birth?: BirthDataInput;
}

export const MuhurthaView: React.FC<Props> = ({
  defaultLat,
  defaultLon,
  defaultTz,
  defaultPlaceName,
  birth,
}) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);
  const [place, setPlace] = useState<PlaceResult | null>(() =>
    placeFromParts(defaultLat, defaultLon, defaultTz, defaultPlaceName)
  );
  const [dateStr, setDateStr] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<MuhurthaReport | null>(null);
  const [timelineTab, setTimelineTab] = useState<"horas" | "choghadiyas">("horas");
  const [finderEvent, setFinderEvent] = useState("business start");
  const [finderDays, setFinderDays] = useState(7);
  const [finderResult, setFinderResult] = useState<MuhurthaFinderResult | null>(null);
  const [finderLoading, setFinderLoading] = useState(false);
  const [finderError, setFinderError] = useState<string | null>(null);

  const loadMuhurtha = async (params: BirthDataInput) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMuhurtha(params);
      setReport(res);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const activePlace = placeFromParts(defaultLat, defaultLon, defaultTz, defaultPlaceName);
    if (!activePlace) {
      // No active chart with a resolved place: prefill the browser's local
      // date and time, but do not compute or guess a city.
      setDateStr(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
      setTimeStr(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
      setReport(null);
      return;
    }
    // The report is computed for the place's timezone, so "now" must be
    // expressed in that timezone's wall-clock fields. Sending the browser's
    // local wall-clock (e.g. Berlin 18:22) labelled as the place's timezone
    // (Asia/Kathmandu) shifted the whole report by the timezone offset.
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: activePlace.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const year = get("year");
    const month = get("month");
    const day = get("day");
    const hour = get("hour");
    const minute = get("minute");
    setDateStr(`${year}-${pad(month)}-${pad(day)}`);
    setTimeStr(`${pad(hour)}:${pad(minute)}`);
    loadMuhurtha({
      year,
      month,
      day,
      hour,
      minute,
      second: 0,
      latitude: activePlace.latitude,
      longitude: activePlace.longitude,
      timezone: activePlace.timezone,
      place_name: activePlace.name,
    });
  }, [defaultLat, defaultLon, defaultTz, defaultPlaceName]);

  const buildInput = (location: PlaceResult | null): BirthDataInput | null => {
    if (!location || !dateStr || !timeStr) return null;
    const [year, month, day] = dateStr.split("-").map(Number);
    const [hour, minute] = timeStr.split(":").map(Number);
    if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) return null;
    return {
      year,
      month,
      day,
      hour,
      minute,
      second: 0,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      place_name: location.name,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!place) {
      setFormError(L(
        "Choose a location for the Muhurta. Sunrise, Hora and Rahu Kalam depend on it.",
        "मुहूर्तका लागि स्थान छान्नुहोस्। सूर्योदय, होरा र राहु काल यसैमा निर्भर गर्दछन्।"
      ));
      return;
    }
    const params = buildInput(place);
    if (!params) {
      setFormError(L("Enter a valid date and time for the Muhurta.", "मुहूर्तको लागि मान्य मिति र समय भर्नुहोस्।"));
      return;
    }
    loadMuhurtha(params);
  };

   return (
     <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
       {/* Header Banner */}
       <div className="card" style={{ padding: "var(--space-5) var(--space-6)" }}>
         <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
           <div
             style={{
               width: "36px",
               height: "36px",
               borderRadius: "var(--radius-md)",
               background: "linear-gradient(135deg, rgba(229,185,76,0.2) 0%, rgba(16,185,129,0.2) 100%)",
               border: "1px solid rgba(229,185,76,0.35)",
               display: "flex",
               alignItems: "center",
               justifyContent: "center",
               flexShrink: 0,
             }}
           >
             <Sun size={18} color="var(--gold-bright)" aria-hidden="true" />
           </div>
           <h2 style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--text-high)" }}>
             {t.muhurtha.title}
           </h2>
         </div>
          <p style={{ color: "var(--text-muted)", fontSize: "var(--type-body)", maxWidth: "860px", lineHeight: 1.5 }}>
           {t.muhurtha.subtitle}
         </p>
       </div>

       {/* Time & Place Form */}
       <form onSubmit={handleSubmit} className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }} noValidate>
         {formError && (
           <div role="alert" style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--rose)", color: "var(--rose)", fontSize: "var(--type-small)" }}>
             {formError}
           </div>
         )}
         <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--space-3)", alignItems: "end" }}>
            <div>
              <label htmlFor="muhurtha-date" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
                {t.birthForm.dob}
              </label>
              <input
                id="muhurtha-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                style={{ width: "100%" }}
              />
            </div>

            <div>
              <label htmlFor="muhurtha-time" style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", display: "block", marginBottom: "4px", fontWeight: 600 }}>
                {t.birthForm.tob}
              </label>
              <input
                id="muhurtha-time"
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                style={{ width: "100%" }}
              />
            </div>

            <div style={{ gridColumn: "1 / -1", maxWidth: "560px" }}>
              <PlacePicker
                inputId="muhurtha-place-search"
                value={place}
                onChange={(next) => {
                  setPlace(next);
                  setFormError(null);
                }}
                label={L("Location", "स्थान")}
                placeholder={t.birthForm.placeSearchPlaceholder}
                lang={lang}
              />
            </div>

            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary"
                style={{
                  height: "40px",
                  padding: "0 var(--space-4)",
                  whiteSpace: "nowrap",
                }}
              >
                <Calendar size={15} aria-hidden="true" />
                {loading ? L("Evaluating...", "मूल्याङ्कन हुँदैछ...") : L("Evaluate Muhurta", "मुहूर्त मूल्याङ्कन गर्नुहोस्")}
              </button>
            </div>
        </div>
      </form>

       {error && (
         <div className="card" style={{ padding: "var(--space-3)", color: "var(--rose)", borderColor: "var(--rose)" }} role="alert">
           {error}
         </div>
       )}

       {/* ── Muhurtha Finder (Phase 7, M7): needs the native's birth chart ── */}
       {birth && (
         <div className="card" style={{ padding: "var(--space-4) var(--space-5)" }}>
           <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-2)" }}>
             <Calendar size={17} color="var(--gold-vivid)" aria-hidden="true" />
             <h3 style={{ fontSize: "var(--type-body)", fontWeight: 700, color: "var(--gold-vivid)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
               {L("Find auspicious windows", "शुभ मुहूर्त खोज्नुहोस्")}
             </h3>
             {finderResult && (
               <span className="chip" style={{ fontSize: "var(--type-micro)", marginLeft: "auto" }}>
                 {finderResult.explanation_source === "llm" ? L("AI explanation", "AI व्याख्या") : L("Template explanation", "ढाँचा व्याख्या")}
               </span>
             )}
           </div>
           <form
             onSubmit={async (e) => {
               e.preventDefault();
               setFinderError(null);
               const current = buildInput(place);
               if (!place || !current) {
                 setFinderError(L("Choose a location and enter a date above first.", "पहिले माथि स्थान छानेर मिति भर्नुहोस्।"));
                 return;
               }
               setFinderLoading(true);
               try {
                 const start = `${current.year}-${String(current.month).padStart(2, "0")}-${String(current.day).padStart(2, "0")}`;
                 const finderBirth: BirthDataInput = {
                   ...(birth || current),
                   latitude: current.latitude,
                   longitude: current.longitude,
                   timezone: current.timezone,
                   place_name: current.place_name,
                 };
                 const res = await fetchMuhurthaFinder(finderEvent, start, finderDays, finderBirth);
                 setFinderResult(res);
               } catch (err: unknown) {
                 setFinderError((err as Error).message);
               } finally {
                 setFinderLoading(false);
               }
             }}
             style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", alignItems: "center" }}
           >
             <select value={finderEvent} onChange={(e) => setFinderEvent(e.target.value)} style={{ height: "40px", padding: "0 var(--space-2)", background: "var(--bg-input)", color: "var(--text-high)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)" }}>
               <option value="business start">{L("Business start", "व्यापार आरम्भ")}</option>
               <option value="marriage">{L("Marriage", "विवाह")}</option>
               <option value="travel">{L("Travel", "यात्रा")}</option>
               <option value="property purchase">{L("Property purchase", "घरजग्गा खरिद")}</option>
               <option value="medical treatment">{L("Medical treatment", "उपचार")}</option>
               <option value="finance">{L("Finance or investment", "वित्त वा लगानी")}</option>
             </select>
             <label style={{ fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
               {L("Days", "दिन")}
               <input type="number" min={1} max={30} value={finderDays} onChange={(e) => setFinderDays(Math.max(1, Math.min(30, Number(e.target.value) || 7)))} style={{ width: "64px", height: "40px", marginLeft: "var(--space-1)", padding: "0 var(--space-2)", background: "var(--bg-input)", color: "var(--text-high)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)" }} />
             </label>
             <button type="submit" disabled={finderLoading} className="btn-primary" style={{ height: "40px", padding: "0 var(--space-4)" }}>
               {finderLoading ? L("Searching...", "खोजिँदैछ...") : L("Find windows", "शुभ अवधि खोज्नुहोस्")}
             </button>
           </form>
           {finderError && (
             <p style={{ color: "var(--rose)", fontSize: "var(--type-small)", marginTop: "var(--space-2)" }} role="alert">{finderError}</p>
           )}
           {finderResult && (
             <div style={{ marginTop: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
               <p style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>{finderResult.trade_off_explanation}</p>
               {finderResult.top_windows.map((w) => (
                 <div key={`${w.date}-${w.time}`} style={{ background: "var(--bg-input)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)", fontSize: "var(--type-small)" }}>
                   <strong style={{ color: "var(--gold-vivid)" }}>{w.date} {w.time}</strong>
                   <span style={{ color: "var(--text-bright)" }}> · {w.score}/100 ({w.verdict})</span>
                   <span style={{ display: "block", color: "var(--text-mid)", marginTop: "2px" }}>
                     {L("Tara Bala", "तारा बल")}: {w.tara_bala}{w.event_suitable === null ? "" : w.event_suitable ? L(" · Suitable for this event", " · यस कार्यका लागि अनुकूल") : L(" · Not ideal for this event", " · यस कार्यका लागि कम अनुकूल")} · {L("Abhijit", "अभिजित")} {w.abhijit_window} · {L("Avoid Rahu Kalam", "राहु काल वर्जित")} ({w.rahu_kalam})
                   </span>
                   <span style={{ display: "block", color: "var(--text-muted)", marginTop: "2px" }}>{w.explanation}</span>
                 </div>
               ))}
             </div>
           )}
         </div>
       )}

       {report && (
         <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
           {/* Main Score & Solar Bounds Card */}
           <div
              className="card"
              style={{
                padding: "var(--space-5) var(--space-6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "var(--space-5)",
                border: `var(--border-width) solid ${
                  report.muhurtha_score >= 70
                    ? "rgba(16, 185, 129, 0.6)"
                    : report.muhurtha_score >= 50
                    ? "rgba(56, 189, 248, 0.6)"
                    : "rgba(244, 63, 94, 0.6)"
                }`,
              }}
           >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1-5)" }}>
                <span
                  style={{
                    fontSize: "2.5rem",
                    fontWeight: 900,
                     color:
                       report.muhurtha_score >= 70
                         ? "var(--emerald)"
                         : report.muhurtha_score >= 50
                         ? "var(--cyan-vivid)"
                         : "var(--rose)",
                  }}
                >
                  {num(report.muhurtha_score)}
                </span>
                <span style={{ fontSize: "1.2rem", color: "var(--text-muted)", fontWeight: 600 }}>/ {num(100)}</span>
                 <span
                   className={`badge ${
                     report.muhurtha_score >= 70
                       ? "badge-emerald"
                       : report.muhurtha_score >= 50
                       ? "badge-cyan"
                       : "badge-rose"
                   }`}
                   style={{ fontSize: "0.85rem", padding: "var(--space-0-5) var(--space-2)" }}
                 >
                  {report.verdict}
                </span>
              </div>
              <p style={{ color: "var(--text-bright)", fontSize: "0.92rem", fontWeight: 500 }}>
                {report.recommendation}
              </p>
            </div>

             <div style={{ display: "flex", gap: "var(--space-4-5)", color: "var(--text-muted)", fontSize: "0.82rem" }}>
              <div>
                 <span style={{ color: "var(--amber)", fontWeight: 600 }}>{t.panchanga.sunrise}:</span> {report.sunrise_time}
              </div>
              <div>
                <span style={{ color: "var(--rose)", fontWeight: 600 }}>{t.panchanga.sunset}:</span> {report.sunset_time}
              </div>
            </div>
          </div>

           {/* Active Hora & Active Choghadiya */}
           <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "var(--space-5)" }}>
             <div className="card" style={{ padding: "var(--space-5)", borderLeft: "var(--border-width-4) solid var(--amber)" }}>
               <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-2)" }}>
                 <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                   {lang === "ne" ? "सक्रिय ग्रह होरा" : "Active Planetary Hora"}
                 </span>
                 <span className={`badge ${report.current_hora.nature === "Benefic" ? "badge-emerald" : "badge-rose"}`}>
                   {report.current_hora.nature}
                 </span>
               </div>
               <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-bright)", marginBottom: "var(--space-0-5)" }}>
                 {lang === "ne" ? (t.planets.names[report.current_hora.ruling_planet as keyof typeof t.planets.names] || report.current_hora.ruling_planet) : report.current_hora.ruling_planet} {lang === "ne" ? "होरा" : "Hora"}
               </h3>
               <p style={{ fontSize: "0.82rem", color: "var(--amber)", marginBottom: "var(--space-2-5)" }}>
                 {report.current_hora.start_time} - {report.current_hora.end_time} ({report.current_hora.period_type})
               </p>
              <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                <strong>{lang === "ne" ? "सिफारिस गरिएका कार्यहरू:" : "Recommended:"}</strong> {report.current_hora.recommended_activities}
              </p>
            </div>

             <div className="card" style={{ padding: "var(--space-5)", borderLeft: "var(--border-width-4) solid var(--cyan-vivid)" }}>
               <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-2)" }}>
                 <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                   {lang === "ne" ? "सक्रिय चौघडिया" : "Active Choghadiya"}
                 </span>
                 <span className={`badge ${report.current_choghadiya.score >= 70 ? "badge-emerald" : "badge-rose"}`}>
                   {report.current_choghadiya.nature}
                 </span>
               </div>
               <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-bright)", marginBottom: "var(--space-0-5)" }}>
                 {report.current_choghadiya.name} {lang === "ne" ? "चौघडिया" : "Choghadiya"}
               </h3>
               <p style={{ fontSize: "0.82rem", color: "var(--cyan-vivid)", marginBottom: "var(--space-2-5)" }}>
                 {report.current_choghadiya.start_time} - {report.current_choghadiya.end_time} ({report.current_choghadiya.period_type})
               </p>
              <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                {lang === "ne" ? "स्वामी:" : "Ruler:"} <strong>{report.current_choghadiya.ruler}</strong> | {lang === "ne" ? "गुणस्तर अङ्क:" : "Quality Score:"} <strong>{num(report.current_choghadiya.score)}/{num(100)}</strong>
              </p>
            </div>
          </div>

           {/* Enterprise Suitability Matrix */}
           <div className="card" style={{ padding: "var(--space-5)" }}>
             <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-bright)", marginBottom: "var(--space-4)" }}>
               {L("Suitability for this Muhurta", "यस मुहूर्तको अनुकूलता")}
             </h3>
             <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--space-2)" }}>
              {[
                { label: lang === "ne" ? "व्यापार सम्झौता" : "Business Contracts", ok: report.suitability.business_contract, icon: Briefcase },
                { label: lang === "ne" ? "आर्थिक लगानी" : "Financial Investment", ok: report.suitability.financial_investment, icon: DollarSign },
                { label: lang === "ne" ? "यात्रा तथा स्थानान्तरण" : "Travel & Relocation", ok: report.suitability.travel, icon: Plane },
                { label: lang === "ne" ? "विवाह संस्कार" : "Marriage Ceremonies", ok: report.suitability.marriage, icon: Heart },
                { label: lang === "ne" ? "घरजग्गा खरिद" : "Real Estate Acquisition", ok: report.suitability.property_purchase, icon: Home },
                { label: lang === "ne" ? "चिकित्सा तथा उपचार" : "Medical Treatments", ok: report.suitability.medical_treatment, icon: Activity },
              ].map((item) => {
                const Icon = item.icon;
                 return (
                   <div
                     key={item.label}
                     style={{
                       padding: "var(--space-1-5) var(--space-3-5)",
                       borderRadius: "var(--radius-md)",
                       background: item.ok ? "rgba(16,185,129,0.06)" : "rgba(244,63,94,0.06)",
                       border: `var(--border-width) solid ${item.ok ? "rgba(16,185,129,0.2)" : "rgba(244,63,94,0.2)"}`,
                       display: "flex",
                       alignItems: "center",
                       gap: "var(--space-2-5)",
                     }}
                   >
                     <Icon size={18} color={item.ok ? "var(--emerald)" : "var(--rose)"} aria-hidden="true" />
                    <div>
                      <div style={{ fontSize: "var(--type-body)", fontWeight: 600, color: "var(--text-bright)" }}>
                        {item.label}
                      </div>
                       <div style={{ fontSize: "var(--type-micro)", color: item.ok ? "var(--emerald)" : "var(--rose)", fontWeight: 600 }}>
                         {item.ok ? (lang === "ne" ? "शुभ (अनुकूल)" : "Favorable") : (lang === "ne" ? "त्याज्य (वर्जित)" : "Avoid")}
                       </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

           {/* Special Timing Windows & Alerts */}
           <div className="card" style={{ padding: "var(--space-5)" }}>
             <h3 style={{ fontSize: "var(--type-section)", fontWeight: 700, color: "var(--text-bright)", marginBottom: "var(--space-4)" }}>
               {t.muhurtha.auspiciousTimings}
             </h3>
             <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--space-3-5)" }}>
               {/* Abhijit Muhurtha */}
               <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "rgba(229,185,76,0.05)", border: "var(--border-width) solid rgba(229,185,76,0.2)" }}>
                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-0-5)" }}>
                    <span style={{ fontWeight: 600, color: "var(--amber)", fontSize: "var(--type-body)" }}>
                      {lang === "ne" ? "अभिजित मुहूर्त (परम शुभ)" : "Abhijit Muhurtha"}
                    </span>
                   {report.abhijit_muhurtha.is_active && <span className="badge badge-emerald">{lang === "ne" ? "अहिले सक्रिय" : "ACTIVE NOW"}</span>}
                 </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {report.abhijit_muhurtha.start_time} - {report.abhijit_muhurtha.end_time}
                </div>
                 <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-0-5)" }}>
                   {report.abhijit_muhurtha.notes}
                 </div>
              </div>

               {/* Brahma Muhurtha */}
               <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "rgba(56,189,248,0.05)", border: "var(--border-width) solid rgba(56,189,248,0.2)" }}>
                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-0-5)" }}>
                    <span style={{ fontWeight: 600, color: "var(--cyan-vivid)", fontSize: "var(--type-body)" }}>
                      {lang === "ne" ? "ब्रह्म मुहूर्त (साधना/आरम्भ)" : "Brahma Muhurtha"}
                    </span>
                   {report.brahma_muhurtha.is_active && <span className="badge badge-cyan">{lang === "ne" ? "अहिले सक्रिय" : "ACTIVE NOW"}</span>}
                 </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {report.brahma_muhurtha.start_time} - {report.brahma_muhurtha.end_time}
                </div>
                 <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-0-5)" }}>
                   {report.brahma_muhurtha.notes}
                 </div>
              </div>

               {/* Rahu Kalam */}
               <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "rgba(244,63,94,0.05)", border: "var(--border-width) solid rgba(244,63,94,0.2)" }}>
                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-0-5)" }}>
                    <span style={{ fontWeight: 600, color: "var(--rose)", fontSize: "var(--type-body)" }}>
                      {lang === "ne" ? "राहु काल (सर्वथा त्याज्य)" : "Rahu Kalam (Avoid)"}
                    </span>
                   {report.rahu_kalam.is_active && <span className="badge badge-rose">{lang === "ne" ? "सचेत: अहिले सक्रिय" : "ALERT: ACTIVE"}</span>}
                 </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {report.rahu_kalam.start_time} - {report.rahu_kalam.end_time}
                </div>
                 <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-0-5)" }}>
                   {report.rahu_kalam.notes}
                 </div>
              </div>

               {/* Yamaganda */}
               <div style={{ padding: "var(--space-3-5)", borderRadius: "var(--radius-md)", background: "var(--bg-subtle)", border: "var(--border-width) solid var(--border-subtle)" }}>
                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-0-5)" }}>
                   <span style={{ fontWeight: 600, color: "var(--text-bright)", fontSize: "var(--type-body)" }}>
                     {lang === "ne" ? "यमघण्ट काल (वर्जित)" : "Yamaganda (Avoid)"}
                   </span>
                   {report.yamaganda.is_active && <span className="badge badge-rose">{lang === "ne" ? "सक्रिय" : "ACTIVE"}</span>}
                 </div>
                <div style={{ fontSize: "var(--type-small)", color: "var(--text-bright)" }}>
                  {report.yamaganda.start_time} - {report.yamaganda.end_time}
                </div>
                 <div style={{ fontSize: "var(--type-micro)", color: "var(--text-muted)", marginTop: "var(--space-0-5)" }}>
                   {report.yamaganda.notes}
                 </div>
              </div>
            </div>
          </div>

           {/* Timeline Switcher: Horas vs Choghadiyas */}
           <div className="card" style={{ padding: "var(--space-5)" }}>
             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)" }}>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-bright)" }}>
                {L("Day timeline: Hora and Choghadiya", "दिनको कालचक्र: होरा र चौघडिया")}
              </h3>
               <div style={{ display: "flex", gap: "var(--space-1-5)" }}>
                 <button
                   type="button"
                   onClick={() => setTimelineTab("horas")}
                   aria-pressed={timelineTab === "horas"}
                   className={`badge ${timelineTab === "horas" ? "badge-gold" : "badge-cyan"}`}
                   style={{
                     cursor: "pointer",
                     padding: "var(--space-1-5) var(--space-3-5)",
                     background: timelineTab === "horas" ? "var(--gold-dim)" : "transparent",
                   }}
                >
                  {t.muhurtha.tabHoras}
                </button>
                 <button
                   type="button"
                   onClick={() => setTimelineTab("choghadiyas")}
                   aria-pressed={timelineTab === "choghadiyas"}
                   className={`badge ${timelineTab === "choghadiyas" ? "badge-gold" : "badge-cyan"}`}
                   style={{
                     cursor: "pointer",
                     padding: "var(--space-1-5) var(--space-3-5)",
                     background: timelineTab === "choghadiyas" ? "var(--gold-dim)" : "transparent",
                   }}
                >
                  {t.muhurtha.tabChoghadiyas}
                </button>
              </div>
            </div>

             {timelineTab === "horas" && (
               <div style={{ overflowX: "auto" }}>
                 <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                   <thead>
                     <tr style={{ borderBottom: "var(--border-width) solid var(--border-subtle)", textAlign: "left", color: "var(--text-muted)" }}>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableIndex}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableTime}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableRulingPlanet}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableNature}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableActivities}</th>
                     </tr>
                   </thead>
                   <tbody>
                     {[...report.day_horas, ...report.night_horas].map((h) => (
                       <tr
                         key={h.hora_index}
                         style={{
                           borderBottom: "var(--border-width) solid var(--border-subtle)",
                           background: h.is_current ? "var(--gold-dim)" : "transparent",
                         }}
                       >
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", fontWeight: 600, color: "var(--text-dim)" }}>
                           {num(h.hora_index)} ({h.period_type === "Day" ? t.muhurtha.day : t.muhurtha.night})
                         </td>
                          <td style={{ padding: "var(--space-2-5) var(--space-3)", color: h.is_current ? "var(--amber)" : "var(--text-bright)", fontWeight: h.is_current ? 700 : 400 }}>
                           {num(h.start_time)} - {num(h.end_time)} {h.is_current && `(${t.muhurtha.activeBadge})`}
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", fontWeight: 600, color: "var(--text-bright)" }}>
                           {lang === "ne" ? (t.planets.names[h.ruling_planet as keyof typeof t.planets.names] || h.ruling_planet) : h.ruling_planet}
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)" }}>
                           <span className={`badge ${h.nature === "Benefic" ? "badge-emerald" : "badge-rose"}`}>
                             {h.nature === "Benefic" ? t.muhurtha.benefic : t.muhurtha.malefic}
                           </span>
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", color: "var(--text-muted)", fontSize: "0.8rem" }}>
                           {h.recommended_activities}
                         </td>
                       </tr>
                     ))}
                   </tbody>
                </table>
              </div>
            )}

             {timelineTab === "choghadiyas" && (
               <div style={{ overflowX: "auto" }}>
                 <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                   <thead>
                     <tr style={{ borderBottom: "var(--border-width) solid var(--border-subtle)", textAlign: "left", color: "var(--text-muted)" }}>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableIndex}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableTime}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableChoghadiya}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableNature}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableRulingPlanet}</th>
                       <th style={{ padding: "var(--space-2) var(--space-3)" }}>{t.muhurtha.tableScore}</th>
                     </tr>
                   </thead>
                   <tbody>
                     {[...report.day_choghadiyas, ...report.night_choghadiyas].map((c, idx) => (
                       <tr
                         key={idx}
                         style={{
                           borderBottom: "var(--border-width) solid var(--border-subtle)",
                           background: c.is_current ? "var(--cyan-dim)" : "transparent",
                         }}
                       >
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", fontWeight: 600, color: "var(--text-dim)" }}>
                           {num(c.index)} ({c.period_type === "Day" ? t.muhurtha.day : t.muhurtha.night})
                         </td>
                          <td style={{ padding: "var(--space-2-5) var(--space-3)", color: c.is_current ? "var(--cyan-vivid)" : "var(--text-bright)", fontWeight: c.is_current ? 700 : 400 }}>
                           {num(c.start_time)} - {num(c.end_time)} {c.is_current && `(${t.muhurtha.activeBadge})`}
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", fontWeight: 600, color: "var(--text-bright)" }}>
                           {c.name}
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)" }}>
                           <span className={`badge ${c.score >= 70 ? "badge-emerald" : "badge-rose"}`}>
                             {c.nature}
                           </span>
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", color: "var(--text-muted)" }}>
                           {lang === "ne" ? (t.planets.names[c.ruler as keyof typeof t.planets.names] || c.ruler) : c.ruler}
                         </td>
                         <td style={{ padding: "var(--space-2-5) var(--space-3)", fontWeight: 600, color: c.score >= 70 ? "var(--emerald)" : "var(--rose)" }}>
                           {num(c.score)}/100
                         </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
