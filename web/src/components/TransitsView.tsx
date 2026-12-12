"use client";

import React, { useState, useEffect } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { BirthDataInput, SadeSatiScanReport, TransitReport, TransitWindowReport } from "@/lib/types";
import { fetchSadeSatiScan, fetchTransits, fetchTransitWindow } from "@/lib/api";
import { Skeleton } from "@/components/Skeleton";
import { Compass, AlertTriangle, ShieldCheck, Sparkles, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { houseLabels } from "@/lib/houseLabels";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  birth: BirthDataInput;
  onNavigateToChart?: () => void;
}

const SIGN_NUM: Record<string, number> = {
  Aries: 1, Taurus: 2, Gemini: 3, Cancer: 4, Leo: 5, Virgo: 6,
  Libra: 7, Scorpio: 8, Sagittarius: 9, Capricorn: 10, Aquarius: 11, Pisces: 12,
};

const PLANET_ABBR: Record<string, string> = {
  Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju",
  Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke",
};

// Fixed North Indian house centres in a 400x400 box, H1 to H12.
const HOUSE_CENTRES: [number, number][] = [
  [200, 92], [100, 46], [46, 100], [92, 200], [46, 300], [100, 354],
  [200, 308], [300, 354], [354, 300], [308, 200], [354, 100], [300, 46],
];

export const TransitsView: React.FC<Props> = ({ birth }) => {
  const { t, lang, num, deg } = useLanguage();
  const [transitDate, setTransitDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [report, setReport] = useState<TransitReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<SadeSatiScanReport | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [windowReport, setWindowReport] = useState<TransitWindowReport | null>(null);
  const [windowLoading, setWindowLoading] = useState(false);
  const [windowError, setWindowError] = useState<string | null>(null);

  const loadScan = async () => {
    setScanLoading(true);
    setScanError(null);
    try {
      setScan(await fetchSadeSatiScan(birth));
    } catch (e: unknown) {
      setScanError((e as Error).message);
    } finally {
      setScanLoading(false);
    }
  };

  const loadWindow = async () => {
    setWindowLoading(true);
    setWindowError(null);
    try {
      setWindowReport(await fetchTransitWindow(birth, 180));
    } catch (e: unknown) {
      setWindowError((e as Error).message);
    } finally {
      setWindowLoading(false);
    }
  };

  useEffect(() => {
    loadScan();
    loadWindow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birth]);

  const loadTransits = async (dateStr?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTransits(birth, dateStr || transitDate);
      setReport(data);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransits(transitDate);
  }, [birth, transitDate]);

  const isNe = lang === "ne";
  const todayStr = new Date().toISOString().split("T")[0];

  const stepDate = (days: number) => {
    const d = new Date(`${transitDate}T12:00:00`);
    d.setDate(d.getDate() + days);
    setTransitDate(d.toISOString().split("T")[0]);
  };

  const stepMonth = (months: number) => {
    const d = new Date(`${transitDate}T12:00:00`);
    d.setMonth(d.getMonth() + months);
    setTransitDate(d.toISOString().split("T")[0]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {/* Top Controller */}
      <div className="card" style={{ padding: "var(--space-4) var(--space-5)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-3)" }}>
        <div>
          <h2 style={{ fontSize: "var(--type-heading)", fontWeight: 700, display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--text-high)" }}>
            <Compass size={18} color="var(--gold-vivid)" aria-hidden="true" />
            {t.transits.title}
          </h2>
          <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
            {t.transits.subtitle}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <label style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
            <Calendar size={13} aria-hidden="true" /> {t.transits.transitDate}
          </label>
          <button type="button" className="chip" onClick={() => stepMonth(-1)} aria-label={isNe ? "एक महिना अगाडि" : "One month back"}>
            <ChevronLeft size={13} aria-hidden="true" />
            <ChevronLeft size={13} aria-hidden="true" style={{ marginLeft: "-9px" }} />
          </button>
          <button type="button" className="chip" onClick={() => stepDate(-1)} aria-label={isNe ? "एक दिन अगाडि" : "One day back"}>
            <ChevronLeft size={13} aria-hidden="true" />
          </button>
          <input
            type="date"
            value={transitDate}
            onChange={(e) => setTransitDate(e.target.value)}
            style={{ width: "auto" }}
            aria-label="Transit evaluation date"
          />
          <button type="button" className="chip" onClick={() => stepDate(1)} aria-label={isNe ? "एक दिन पछाडि" : "One day forward"}>
            <ChevronRight size={13} aria-hidden="true" />
          </button>
          <button type="button" className="chip" onClick={() => stepMonth(1)} aria-label={isNe ? "एक महिना पछाडि" : "One month forward"}>
            <ChevronRight size={13} aria-hidden="true" />
            <ChevronRight size={13} aria-hidden="true" style={{ marginLeft: "-9px" }} />
          </button>
          <button
            type="button"
            className={`chip${transitDate === todayStr ? " active" : ""}`}
            onClick={() => setTransitDate(todayStr)}
            aria-pressed={transitDate === todayStr}
          >
            {isNe ? "आज" : "Today"}
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
            <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <Skeleton width="40%" height="16px" />
              <Skeleton width="60%" height="24px" />
              <Skeleton width="90%" height="14px" />
            </div>
            <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <Skeleton width="40%" height="16px" />
              <Skeleton width="60%" height="24px" />
              <Skeleton width="90%" height="14px" />
            </div>
          </div>
          <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <Skeleton width="30%" height="20px" />
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} width="100%" height="32px" />
            ))}
          </div>
        </div>
      )}

      {error && <ErrorRetryState message={error} onRetry={loadTransits} />}

      {report && !loading && (
        <>
          {/* Key Indicators Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
            {/* Sade Sati Card */}
            <div className="card" style={{ padding: "var(--space-5)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--space-3)" }}>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", letterSpacing: "0.06em" }}>{t.transits.saturnTransit}</span>
                {report.sade_sati.is_active ? (
                  <span className="badge badge-rose" style={{ gap: "4px" }}>
                    <AlertTriangle size={11} aria-hidden="true" /> {t.transits.active}
                  </span>
                ) : (
                  <span className="badge badge-emerald" style={{ gap: "4px" }}>
                    <ShieldCheck size={11} aria-hidden="true" /> {t.transits.inactive}
                  </span>
                )}
              </div>

              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-high)", marginBottom: "var(--space-1)" }}>
                {report.sade_sati.is_active ? report.sade_sati.phase : t.transits.noCycle}
              </h3>
              <p style={{ fontSize: "var(--type-body)", color: "var(--text-mid)", lineHeight: 1.5 }}>
                {lang === "ne" ? (
                  <>
                    {t.transits.currentlyIn} <strong style={{ color: "var(--gold-bright)" }}>{t.zodiac.signs[report.sade_sati.saturn_sign as keyof typeof t.zodiac.signs] || report.sade_sati.saturn_sign}</strong> राशिमा ({t.zodiac.signs[report.sade_sati.natal_moon_sign as keyof typeof t.zodiac.signs] || report.sade_sati.natal_moon_sign} स्थित जन्म चन्द्रमाबाट भाव {num(report.sade_sati.house_from_moon)})।
                  </>
                ) : (
                  <>
                    Saturn currently in <strong style={{ color: "var(--gold-bright)" }}>{report.sade_sati.saturn_sign}</strong> ({report.sade_sati.house_from_moon}{[1, 2, 3].includes(report.sade_sati.house_from_moon) ? ["st", "nd", "rd"][report.sade_sati.house_from_moon - 1] : "th"} from Natal Moon in {report.sade_sati.natal_moon_sign}).
                  </>
                )}
              </p>

              <div style={{ display: "flex", gap: "4px", marginTop: "var(--space-3)" }} role="img" aria-label={isNe ? "साढेसाती चरण" : "Sade Sati phase"}>
                {[
                  { house: 12, en: "Rising", ne: "उदय" },
                  { house: 1, en: "Peak", ne: "शिखर" },
                  { house: 2, en: "Setting", ne: "अस्त" },
                ].map((phase) => {
                  const active = report.sade_sati.is_active && report.sade_sati.house_from_moon === phase.house;
                  return (
                    <div
                      key={phase.house}
                      style={{
                        flex: 1,
                        textAlign: "center",
                        padding: "6px 2px",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "var(--type-micro)",
                        fontWeight: active ? 700 : 500,
                        background: active ? "var(--gold-dim)" : "var(--bg-subtle)",
                        border: active ? "1px solid var(--gold-border)" : "1px solid var(--border-subtle)",
                        color: active ? "var(--gold-bright)" : "var(--text-mid)",
                      }}
                    >
                      {isNe ? phase.ne : phase.en}
                    </div>
                  );
                })}
              </div>

              {(report.sade_sati.is_ashtama_shani || report.sade_sati.is_kantaka_shani) && (
                <div style={{ marginTop: "var(--space-3)", display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  {report.sade_sati.is_ashtama_shani && (
                    <span className="badge badge-rose">{t.transits.ashtamaShani}</span>
                  )}
                  {report.sade_sati.is_kantaka_shani && (
                    <span className="badge badge-rose">{t.transits.kantakaShani}</span>
                  )}
                </div>
              )}
            </div>

            {/* Double Transit Card */}
            <div className="card" style={{ padding: "var(--space-5)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--space-3)" }}>
                <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", letterSpacing: "0.06em" }}>{t.transits.doubleTransit}</span>
                <span className="badge badge-gold" style={{ gap: "4px" }}>
                  <Sparkles size={11} aria-hidden="true" /> {t.transits.auspicious}
                </span>
              </div>

              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--gold-bright)", marginBottom: "var(--space-1)" }}>
                {report.double_transit_houses.length > 0
                  ? `${t.transits.doubleTransitHouses} ${report.double_transit_houses.map((h) => num(h)).join(", ")}`
                  : t.transits.noDoubleTransit}
              </h3>
              <p style={{ fontSize: "var(--type-body)", color: "var(--text-mid)", lineHeight: 1.5 }}>
                {t.transits.doubleTransitDesc}
              </p>
              {scan && (() => {
                const next = scan.double_transit_windows.find((w) => w.end >= todayStr);
                if (!next) return null;
                const running = next.start <= todayStr;
                return (
                  <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "var(--space-2)" }}>
                    {running
                      ? isNe
                        ? `हाल चलिरहेको छ, ${num(next.end)} सम्म।`
                        : `Running now, until ${next.end}.`
                      : isNe
                        ? `अर्को अवधि: ${num(next.start)} देखि ${num(next.end)} सम्म।`
                        : `Next window: ${next.start} to ${next.end}.`}
                  </p>
                );
              })()}
            </div>
          </div>

          {/* Transit chart over natal houses */}
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, margin: "0 0 var(--space-1)", color: "var(--text-high)" }}>
              {isNe ? "गोचर कुण्डली" : "Transit chart"}
            </h3>
            <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: "0 0 var(--space-3)" }}>
              {isNe
                ? "जन्म लग्नबाट भावहरू। नीलो अक्षर गोचर ग्रह हुन्, अङ्क राशि हो।"
                : "Houses from the natal Lagna. Blue letters are transiting planets, the number is the sign."}
            </p>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <svg
                viewBox="0 0 400 400"
                role="img"
                aria-label={isNe ? "गोचर कुण्डली" : "Transit chart"}
                style={{ width: "min(420px, 100%)", height: "auto" }}
              >
                <rect x="1" y="1" width="398" height="398" fill="none" stroke="var(--border-subtle)" strokeWidth="1.5" />
                <line x1="0" y1="0" x2="400" y2="400" stroke="var(--border-subtle)" />
                <line x1="400" y1="0" x2="0" y2="400" stroke="var(--border-subtle)" />
                <polygon points="200,0 400,200 200,400 0,200" fill="none" stroke="var(--border-subtle)" />
                {HOUSE_CENTRES.map(([cx, cy], i) => {
                  const house = i + 1;
                  const lagnaSign = (() => {
                    const ref = report.planets[0];
                    if (!ref) return 1;
                    return ((SIGN_NUM[ref.sign] - ref.house_from_lagna) % 12 + 12) % 12 + 1;
                  })();
                  const signNum = ((lagnaSign + house - 2) % 12) + 1;
                  const inHouse = report.planets.filter((p) => p.house_from_lagna === house);
                  const isDouble = report.double_transit_houses.includes(house);
                  return (
                    <g key={house}>
                      {isDouble && (
                        <circle cx={cx} cy={cy} r="34" fill="var(--gold-dim)" stroke="var(--gold-border)" strokeDasharray="4 3" />
                      )}
                      <text x={cx} y={cy - 16} textAnchor="middle" fontSize="11" fill="var(--text-low)" fontFamily="var(--font-mono)">
                        {num(signNum)}
                      </text>
                      <text
                        x={cx}
                        y={cy + 8}
                        textAnchor="middle"
                        fontSize="15"
                        fontWeight="700"
                        fill="var(--cyan-vivid)"
                      >
                        {inHouse.map((p) => `${PLANET_ABBR[p.name] || p.name}${p.retrograde ? "℞" : ""}`).join(" ")}
                      </text>
                      <text x={cx} y={cy + 26} textAnchor="middle" fontSize="10" fill="var(--text-mid)">
                        {houseLabels(isNe)[i]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: "var(--space-2) 0 0", textAlign: "center" }}>
              {isNe
                ? "सुनौलो घेरा दोहोरो गोचर भएको भाव हो।"
                : "A gold ring marks a double-transit house."}
            </p>
          </div>

          {/* Planetary Transits Table */}
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, marginBottom: "var(--space-3)", color: "var(--text-high)" }}>
              {t.transits.currentPositions}
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table className="stagger-rows" style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--type-body)", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tablePlanet}</th>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tableTransitSign}</th>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tableDegree}</th>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tableFromLagna}</th>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tableFromMoon}</th>
                    <th style={{ padding: "var(--space-2)" }}>{t.transits.tableMotion}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.planets.map((p, idx) => (
                    <tr
                      key={`${p.name}-${idx}`}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: idx % 2 === 0 ? "transparent" : "var(--bg-subtle)",
                      }}
                    >
                      <td style={{ padding: "var(--space-3) var(--space-2)", fontWeight: 600 }}>
                        {lang === "ne" ? (t.planets.names[p.name as keyof typeof t.planets.names] || p.name) : p.name}
                      </td>
                      <td style={{ padding: "var(--space-3) var(--space-2)" }}>
                        <span className="badge badge-cyan">
                          {lang === "ne" ? (t.zodiac.signs[p.sign as keyof typeof t.zodiac.signs] || p.sign) : p.sign}
                        </span>
                      </td>
                      <td style={{ padding: "var(--space-3) var(--space-2)", fontFamily: "var(--font-mono)", fontSize: "var(--type-data)" }}>
                        {deg(p.degree_in_sign)}
                      </td>
                      <td style={{ padding: "var(--space-3) var(--space-2)" }}>
                        {lang === "ne" ? `भाव ${num(p.house_from_lagna)}` : `House ${p.house_from_lagna}`}
                        <span style={{ color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                          {" · "}{houseLabels(isNe)[p.house_from_lagna - 1]}
                        </span>
                      </td>
                      <td style={{ padding: "var(--space-3) var(--space-2)", color: "var(--gold-bright)", fontWeight: 500 }}>
                        {lang === "ne" ? `भाव ${num(p.house_from_moon)}` : `House ${p.house_from_moon}`}
                        <span style={{ color: "var(--text-mid)", fontSize: "var(--type-micro)", fontWeight: 400 }}>
                          {" · "}{houseLabels(isNe)[p.house_from_moon - 1]}
                        </span>
                      </td>
                      <td style={{ padding: "var(--space-3) var(--space-2)" }}>
                        {p.retrograde ? (
                          <span className="badge badge-rose">{t.transits.retrograde}</span>
                        ) : (
                          <span className="badge badge-emerald">{t.transits.direct}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Upcoming ingresses and stations */}
          <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div>
              <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-high)", margin: 0 }}>
                {isNe ? "आगामी परिवर्तनहरू" : "Upcoming changes"}
              </h3>
              <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
                {isNe
                  ? "अर्को १८० दिनमा राशि परिवर्तन र वक्री/मार्गी हुने मितिहरू।"
                  : "Sign changes and stations in the next 180 days."}
              </p>
            </div>

            {windowLoading && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} width="100%" height="32px" />
                ))}
              </div>
            )}
            {windowError && <ErrorRetryState message={windowError} onRetry={loadWindow} />}

            {windowReport && !windowLoading && (() => {
              const events = windowReport.events
                .filter((e) => !(e.event_type === "ingress" && e.planet === "Moon"))
                .slice()
                .sort((a, b) => a.date.localeCompare(b.date));
              const nextChandra = windowReport.chandrashtama_periods.find(
                (p) => p.end_date >= todayStr
              );
              return (
                <>
                  {events.length === 0 && (
                    <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
                      {isNe ? "यस अवधिमा परिवर्तन छैन।" : "No changes in this window."}
                    </p>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                    {events.map((e, idx) => (
                      <div
                        key={`${e.planet}-${e.date}-${idx}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "var(--space-2)",
                          padding: "var(--space-2) var(--space-3)",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-subtle)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <span style={{ fontSize: "var(--type-small)", color: "var(--text-high)" }}>
                          <strong>
                            {isNe
                              ? t.planets.names[e.planet as keyof typeof t.planets.names] || e.planet
                              : e.planet}
                          </strong>{" "}
                          {e.event_type === "ingress" && e.sign_to
                            ? isNe
                              ? `${t.zodiac.signs[e.sign_to as keyof typeof t.zodiac.signs] || e.sign_to} राशिमा प्रवेश`
                              : `enters ${e.sign_to}`
                            : e.direction === "retrograde"
                              ? isNe
                                ? "वक्री हुन्छ"
                                : "turns retrograde"
                              : isNe
                                ? "मार्गी हुन्छ"
                                : "turns direct"}
                          {e.house_from_moon ? (
                            <span style={{ color: "var(--text-mid)" }}>
                              {" · "}
                              {isNe ? `चन्द्रमाबाट भाव ${num(e.house_from_moon)}` : `House ${e.house_from_moon} from Moon`}
                              {" · "}
                              {houseLabels(isNe)[e.house_from_moon - 1]}
                            </span>
                          ) : null}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                          {num(e.date.slice(0, 10))}
                        </span>
                      </div>
                    ))}
                  </div>
                  {nextChandra && (
                    <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
                      {isNe
                        ? `चन्द्राष्टम: ${num(nextChandra.start_date.slice(0, 10))} देखि ${num(nextChandra.end_date.slice(0, 10))} सम्म।`
                        : `Chandrashtama: ${nextChandra.start_date.slice(0, 10)} to ${nextChandra.end_date.slice(0, 10)}.`}
                    </p>
                  )}
                </>
              );
            })()}
          </div>

          {/* Dated Sade Sati periods and double-transit windows */}
          <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <div>
              <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-high)", margin: 0 }}>
                {lang === "ne" ? "साढेसाती अवधि र दोहोरो गोचर" : "Sade Sati periods and double transit"}
              </h3>
              <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
                {lang === "ne"
                  ? "आजदेखि १० वर्ष अगाडि र पछाडिका मितिसहितका अवधि।"
                  : "Dated periods, 10 years either side of today. The current period is highlighted."}
              </p>
            </div>

            {scanLoading && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} width="100%" height="32px" />
                ))}
              </div>
            )}

            {scanError && <ErrorRetryState message={scanError} onRetry={loadScan} />}

            {scan && !scanLoading && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                  {scan.sade_sati_periods.length === 0 && (
                    <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", margin: 0 }}>
                      {lang === "ne" ? "यस अवधिमा साढेसाती छैन।" : "No Sade Sati in this window."}
                    </p>
                  )}
                  {scan.sade_sati_periods.map((p, idx) => {
                    const today = new Date().toISOString().split("T")[0];
                    const isCurrent = p.start <= today && today <= p.end;
                    return (
                      <div
                        key={`${p.phase}-${p.start}-${idx}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "var(--space-2)",
                          padding: "var(--space-2) var(--space-3)",
                          borderRadius: "var(--radius-sm)",
                          background: isCurrent ? "var(--gold-dim)" : "var(--bg-subtle)",
                          border: isCurrent ? "1px solid var(--gold-border)" : "1px solid var(--border-subtle)",
                        }}
                      >
                        <span style={{ fontWeight: 600, color: isCurrent ? "var(--gold-bright)" : "var(--text-high)", fontSize: "var(--type-small)" }}>
                          {p.phase} · {lang === "ne" ? (t.zodiac.signs[p.saturn_sign as keyof typeof t.zodiac.signs] || p.saturn_sign) : p.saturn_sign}
                          {isCurrent && <span className="badge badge-gold" style={{ marginLeft: "8px" }}>{lang === "ne" ? "हाल" : "Now"}</span>}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                          {num(p.start)} → {num(p.end)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {scan.double_transit_windows.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                    <h4 style={{ fontSize: "var(--type-label)", fontWeight: 700, color: "var(--text-high)", margin: 0 }}>
                      {lang === "ne" ? "दोहोरो गोचर झ्यालहरू" : "Double-transit windows"}
                    </h4>
                    {scan.double_transit_windows.map((w, idx) => {
                      const today = new Date().toISOString().split("T")[0];
                      const isCurrent = w.start <= today && today <= w.end;
                      return (
                        <div
                          key={`${w.start}-${idx}`}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "var(--space-2)",
                            padding: "var(--space-2) var(--space-3)",
                            borderRadius: "var(--radius-sm)",
                            background: isCurrent ? "var(--gold-dim)" : "var(--bg-subtle)",
                            border: isCurrent ? "1px solid var(--gold-border)" : "1px solid var(--border-subtle)",
                          }}
                        >
                          <span style={{ fontWeight: 600, color: isCurrent ? "var(--gold-bright)" : "var(--text-high)", fontSize: "var(--type-small)" }}>
                            {lang === "ne"
                              ? `भाव ${w.houses.map((h) => num(h)).join(", ")}`
                              : `Houses ${w.houses.join(", ")}`}
                            {isCurrent && <span className="badge badge-gold" style={{ marginLeft: "8px" }}>{lang === "ne" ? "हाल" : "Now"}</span>}
                          </span>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
                            {num(w.start)} → {num(w.end)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
