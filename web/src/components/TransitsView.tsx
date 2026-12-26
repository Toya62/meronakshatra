"use client";

import React, { useState, useEffect } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { BirthDataInput, SadeSatiScanReport, TransitPlanet, TransitReport, TransitWindowReport } from "@/lib/types";
import { fetchSadeSatiScan, fetchTransits, fetchTransitWindow } from "@/lib/api";
import { Skeleton } from "@/components/Skeleton";
import { Compass, ShieldCheck, CheckCircle2, Calendar } from "lucide-react";
import { houseLabels } from "@/lib/houseLabels";
import { useLanguage } from "@/context/LanguageContext";
import { useDateMode } from "@/context/DateModeContext";
import { formatSadeSatiPhase } from "@/lib/i18n/formatters";

interface Props {
  birth: BirthDataInput;
  onNavigateToChart?: () => void;
  initialReport?: TransitReport | null;
  initialScan?: SadeSatiScanReport | null;
  transitDate?: string;
  onTransitDateChange?: (date: string) => void;
  active?: boolean;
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

export const TransitsView: React.FC<Props> = ({ birth, initialReport, initialScan, transitDate: controlledDate, onTransitDateChange, active = true }) => {
  const { t, lang, num, deg } = useLanguage();
  const { fmtDate } = useDateMode();
  const isNe = lang === "ne";
  const todayStr = new Date().toISOString().split("T")[0];
  const [internalDate, setInternalDate] = useState(todayStr);
  const transitDate = controlledDate ?? internalDate;
  const setTransitDate = (next: string) => { setInternalDate(next); onTransitDateChange?.(next); };
  const [report, setReport] = useState<TransitReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<SadeSatiScanReport | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [windowReport, setWindowReport] = useState<TransitWindowReport | null>(null);
  const [windowLoading, setWindowLoading] = useState(false);
  const [windowError, setWindowError] = useState<string | null>(null);

  useEffect(() => {
    if (initialScan) setScan(initialScan);
  }, [initialScan]);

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
    setReport(initialReport ?? null);
  }, [birth, initialReport]);

  useEffect(() => {
    if (!active) return;
    if (!initialScan) loadScan();
    loadWindow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birth, active]);

  const loadTransits = async (dateOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      // Only accept a real date string: a click event must never reach the
      // request body (it would make JSON.stringify throw on the DOM node).
      const day = typeof dateOverride === "string" && dateOverride ? dateOverride : transitDate;
      const data = await fetchTransits(birth, day);
      setReport(data);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!active) return;
    if (initialReport && transitDate === todayStr) {
      setReport(initialReport);
      return;
    }
    loadTransits(transitDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birth, transitDate, active]);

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

  const ordinal = (house: number): string => {
    if (isNe) return num(house);
    const suffix = house === 1 ? "st" : house === 2 ? "nd" : house === 3 ? "rd" : "th";
    return `${house}${suffix}`;
  };
  const sadePeriod = scan?.sade_sati_periods.find(
    (period) => period.start <= transitDate && transitDate <= period.end
  ) ?? scan?.sade_sati_periods.find((period) => period.start > transitDate);
  const phaseDescriptions: Record<number, string> = {
    12: t.transits.phaseRisingDesc,
    1: t.transits.phasePeakDesc,
    2: t.transits.phaseSettingDesc,
  };
  const sadePhaseLabels = {
    rising: t.transits.phaseRising,
    peak: t.transits.phasePeak,
    setting: t.transits.phaseSetting,
  };
  const saturnTx = report?.planets.find((p) => p.name === "Saturn");
  const jupiterTx = report?.planets.find((p) => p.name === "Jupiter");
  const signLabel = (s: string) =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;
  const transitSummary = (p: TransitPlanet) =>
    `${t.transits.house.replace("{house}", num(p.house_from_lagna))} · ${isNe ? "चन्द्रमाबाट" : "from Moon"} ${t.transits.house.replace("{house}", num(p.house_from_moon))}`;

  return (
    <div className="timing-stack">
      {/* Top Controller */}
      <div className="card timing-card-compact timing-toolbar">
        <div>
          <h2 className="timing-heading">
            <Compass size={18} color="var(--gold-vivid)" aria-hidden="true" />
            {t.transits.title}
          </h2>
          <p className="timing-subtitle">
            {t.transits.subtitle}
          </p>
        </div>

        <div className="timing-toolbar-start" role="group" aria-label={t.transits.transitDate}>
          <label className="timing-toolbar-start" htmlFor="transit-date">
            <Calendar size={13} aria-hidden="true" /> {t.transits.transitDate}
          </label>
          <span className="transit-date-active" aria-live="polite" title={t.transits.evaluationDate}>
            {fmtDate(transitDate)}
          </span>
          <button type="button" className="chip" onClick={() => stepMonth(-1)} aria-label={t.transits.monthBack}>
            {t.transits.monthBackShort}
          </button>
          <button type="button" className="chip" onClick={() => stepDate(-1)} aria-label={t.transits.dayBack}>
            {t.transits.dayBackShort}
          </button>
          <input
            type="date"
            value={transitDate}
            onChange={(e) => setTransitDate(e.target.value)}
            className="transit-date-input"
            id="transit-date"
            aria-label={t.transits.evaluationDate}
          />
          <button type="button" className="chip" onClick={() => stepDate(1)} aria-label={t.transits.dayForward}>
            {t.transits.dayForwardShort}
          </button>
          <button type="button" className="chip" onClick={() => stepMonth(1)} aria-label={t.transits.monthForward}>
            {t.transits.monthForwardShort}
          </button>
          <button
            type="button"
            className={`chip${transitDate === todayStr ? " active" : ""}`}
            onClick={() => setTransitDate(todayStr)}
            aria-pressed={transitDate === todayStr}
          >
            {t.transits.today}
          </button>
        </div>
      </div>

      {loading && (
        <div className="timing-column-lg" role="status" aria-busy="true">
          <span className="sr-only">{t.common.loading}</span>
          <div className="timing-grid-wide">
            <div className="card timing-card timing-column">
              <Skeleton width="40%" height="16px" />
              <Skeleton width="60%" height="24px" />
              <Skeleton width="90%" height="14px" />
            </div>
            <div className="card timing-card timing-column">
              <Skeleton width="40%" height="16px" />
              <Skeleton width="60%" height="24px" />
              <Skeleton width="90%" height="14px" />
            </div>
          </div>
          <div className="card timing-card timing-column">
            <Skeleton width="30%" height="20px" />
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} width="100%" height="32px" />
            ))}
          </div>
        </div>
      )}

      {error && (
        <ErrorRetryState
          message={error}
          onRetry={() => {
            void loadTransits(transitDate);
          }}
        />
      )}

      {report && !loading && (
        <>
          {/* Key Indicators Grid */}
          <div className="timing-grid-wide">
            {/* Sade Sati Card */}
            <div className="card timing-card">
              <div className="timing-row-between">
                <span className="timing-muted">{t.transits.saturnTransit}</span>
                {report.sade_sati.is_active ? (
                  <span className="badge badge-gold">
                    <ShieldCheck size={11} aria-hidden="true" /> {t.transits.active}
                  </span>
                ) : (
                  <span className="badge badge-emerald">
                    <ShieldCheck size={11} aria-hidden="true" /> {t.transits.inactive}
                  </span>
                )}
              </div>

              <h3 className="current-period-lord">
                {report.sade_sati.is_active
                  ? formatSadeSatiPhase(report.sade_sati.phase, sadePhaseLabels)
                  : t.transits.noCycle}
              </h3>
              <p className="timing-body-text">
                {lang === "ne" ? (
                  <>
                    {t.transits.currentlyIn} <strong className="timing-gold">{t.zodiac.signs[report.sade_sati.saturn_sign as keyof typeof t.zodiac.signs] || report.sade_sati.saturn_sign}</strong> राशिमा ({t.zodiac.signs[report.sade_sati.natal_moon_sign as keyof typeof t.zodiac.signs] || report.sade_sati.natal_moon_sign} स्थित जन्म चन्द्रमाबाट भाव {num(report.sade_sati.house_from_moon)})।
                  </>
                ) : (
                  <>
                    {t.transits.currentlyIn} <strong className="timing-gold">{report.sade_sati.saturn_sign}</strong> ({t.transits.ordinalHouse.replace("{house}", ordinal(report.sade_sati.house_from_moon)).replace("{sign}", report.sade_sati.natal_moon_sign)}).
                  </>
                )}
              </p>

              <div className="sade-phases" role="group" aria-label={t.transits.sadeSati}>
                {[
                  { house: 12, label: t.transits.phaseRising },
                  { house: 1, label: t.transits.phasePeak },
                  { house: 2, label: t.transits.phaseSetting },
                ].map((phase) => {
                  const active = report.sade_sati.is_active && report.sade_sati.house_from_moon === phase.house;
                  return (
                    <div key={phase.house} className={`sade-phase${active ? " is-active" : ""}`} aria-current={active ? "step" : undefined}>
                      {phase.label}
                    </div>
                  );
                })}
              </div>
              <p className="timing-small">
                {report.sade_sati.is_active
                  ? phaseDescriptions[report.sade_sati.house_from_moon] ?? t.transits.phaseInactiveDesc
                  : t.transits.phaseInactiveDesc}
              </p>
              {report.sade_sati.is_active && (
                <p className="timing-small">
                  {isNe
                    ? "यो परिवर्तन र परिपक्वताको अवधि मानिन्छ, सजाय वा श्राप होइन। धैर्य र नियमित दिनचर्याले काम गर्छ।"
                    : "Tradition treats this as a period of change and maturity, not a punishment or a curse. Steady habits and patience help most."}
                </p>
              )}
              {sadePeriod && (
                <p className="timing-date sade-period">
                  {t.transits.period}: {fmtDate(sadePeriod.start)} → {fmtDate(sadePeriod.end)}
                </p>
              )}

              {(report.sade_sati.is_ashtama_shani || report.sade_sati.is_kantaka_shani) && (
                <div className="timing-badge-row">
                  {report.sade_sati.is_ashtama_shani && (
                    <span className="badge badge-gold">{t.transits.ashtamaShani}</span>
                  )}
                  {report.sade_sati.is_kantaka_shani && (
                    <span className="badge badge-gold">{t.transits.kantakaShani}</span>
                  )}
                </div>
              )}
            </div>

            {/* Double Transit Card */}
            <div className="card timing-card">
              <div className="timing-row-between">
                <span className="timing-muted">{t.transits.doubleTransit}</span>
                <span className="badge badge-gold">
                  <CheckCircle2 size={11} aria-hidden="true" /> {t.transits.auspicious}
                </span>
              </div>

              <h3 className="current-period-lord timing-gold">
                {report.double_transit_houses.length > 0
                  ? `${t.transits.doubleTransitHouses} ${report.double_transit_houses.map((h) => num(h)).join(", ")}`
                  : t.transits.noDoubleTransit}
              </h3>
              <p className="timing-body-text">
                {t.transits.doubleTransitDesc}
              </p>
              {scan && (() => {
                const next = scan.double_transit_windows.find((w) => w.end >= todayStr);
                if (!next) return null;
                const running = next.start <= todayStr;
                return (
                  <p className="timing-small">
                    {running
                      ? t.transits.runningUntil.replace("{date}", fmtDate(next.end))
                      : t.transits.nextWindow.replace("{start}", fmtDate(next.start)).replace("{end}", fmtDate(next.end))}
                  </p>
                );
              })()}
            </div>
          </div>

          {/* Saturn and Jupiter transits in plain words */}
          {(saturnTx || jupiterTx) && (
            <div className="card timing-card">
              <div>
                <h3 className="timing-section-title">
                  {isNe ? "शनि र बृहस्पतिको गोचर, सजिलो भाषामा" : "Saturn and Jupiter transits in plain words"}
                </h3>
                <p className="timing-small">
                  {isNe
                    ? "गोचर भनेको अहिले आकाशमा रहेका ग्रह तपाईंको जन्म कुण्डली र जन्म चन्द्रमाबाट कुन भावमा पर्छन् भन्ने हो।"
                    : "A transit (Gochar) is where a planet is in the sky now, counted from your birth Lagna and from your birth Moon."}
                </p>
              </div>
              <div className="timing-grid-wide">
                {saturnTx && (
                  <div style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", padding: "var(--space-3)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                      <strong style={{ color: "var(--gold-bright)" }}>
                        {isNe ? "शनि" : "Saturn"} · {signLabel(saturnTx.sign)} {deg(saturnTx.degree_in_sign)}{saturnTx.retrograde ? (isNe ? " (वक्री)" : " (retrograde)") : ""}
                      </strong>
                      <span className="timing-muted">{transitSummary(saturnTx)}</span>
                    </div>
                    <p className="timing-small" style={{ margin: "6px 0 0" }}>
                      {isNe
                        ? "शनिले धैर्य, मेहनत र कर्तव्यको परीक्षा हुने क्षेत्र देखाउँछ। ऊ ढिलो गराउँछ ताकि बनेको कुरा टिकाउ होस्। चन्द्रमाबाट १२, १ वा २ नम्बर भावमा शनि हुँदा साढे साती भनिन्छ; त्यो परिवर्तन र परिपक्वताको समय हो।"
                        : "Saturn shows where effort, patience and duty are being tested. It slows things down so that what you build can last. Saturn in the 12th, 1st or 2nd house from the Moon is Sade Sati, a period of change and maturity."}
                    </p>
                  </div>
                )}
                {jupiterTx && (
                  <div style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", padding: "var(--space-3)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                      <strong style={{ color: "var(--gold-bright)" }}>
                        {isNe ? "बृहस्पति" : "Jupiter"} · {signLabel(jupiterTx.sign)} {deg(jupiterTx.degree_in_sign)}{jupiterTx.retrograde ? (isNe ? " (वक्री)" : " (retrograde)") : ""}
                      </strong>
                      <span className="timing-muted">{transitSummary(jupiterTx)}</span>
                    </div>
                    <p className="timing-small" style={{ margin: "6px 0 0" }}>
                      {isNe
                        ? "बृहस्पतिले वृद्धि, मार्गदर्शन र सहयोग उपलब्ध हुने क्षेत्र देखाउँछ। लग्न र चन्द्रमाबाट ऊ पर्ने भावले सिक्न, बढ्न वा सहयोग पाउने अवसर कहाँ खुल्छ देखाउँछ।"
                        : "Jupiter shows where growth, guidance and help are available. The houses it touches from Lagna and from the Moon often show where chances to learn, expand or receive support open up."}
                    </p>
                  </div>
                )}
              </div>
              <p className="timing-small">
                {isNe
                  ? "साढे साती (Sade Sati) भनेको शनि चन्द्रमाबाट १२, १ र २ नम्बर भाव हुँदै जाने करिब साढे सात वर्षको चक्र हो। यो सजाय वा श्राप होइन।"
                  : "Sade Sati is the roughly seven-and-a-half-year cycle when Saturn passes the 12th, 1st and 2nd houses from your Moon. It is not a punishment or a curse."}
              </p>
            </div>
          )}

          {/* Transit chart over natal houses */}
          <div className="card timing-card">
            <h3 className="timing-section-title">{t.transits.transitChart}</h3>
            <p className="timing-muted">{t.transits.transitChartDesc}</p>
            <div className="transit-chart-wrap">
              <svg
                viewBox="0 0 400 400"
                role="img"
                aria-label={t.transits.transitChart}
                className="transit-chart"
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
                        <circle cx={cx} cy={cy} r="26" fill="var(--gold-dim)" stroke="var(--gold-border)" strokeDasharray="4 3" />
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
                        fill="var(--gold-bright)"
                      >
                        {inHouse.map((p) => `${PLANET_ABBR[p.name] || p.name}${p.retrograde ? " R" : ""}`).join(" ")}
                      </text>
                      {[1, 4, 7, 10].includes(house) && (
                        <text x={cx} y={cy + 26} textAnchor="middle" fontSize="10" fill="var(--text-mid)">
                          {houseLabels(isNe)[i]}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="timing-muted">{t.transits.doubleTransitRing} {isNe ? "R भनेको वक्री हो।" : "R means retrograde."}</p>
          </div>

          {/* Planetary Transits Table */}
          <div className="card timing-card">
            <h3 className="timing-section-title">{t.transits.currentPositions}</h3>
            {report.planets.length === 0 ? (
              <p className="timing-small">{t.transits.noPositions}</p>
            ) : (
              <div className="transit-table-wrap">
                <table className="transit-table stagger-rows">
                  <caption>{t.transits.tableCaption}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.transits.tablePlanet}</th>
                      <th scope="col">{t.transits.tableTransitSign}</th>
                      <th scope="col">{t.transits.tableDegree}</th>
                      <th scope="col">{t.transits.tableFromLagna}</th>
                      <th scope="col">{t.transits.tableFromMoon}</th>
                      <th scope="col">{t.transits.tableMotion}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.planets.map((planet, idx) => (
                      <tr key={`${planet.name}-${idx}`}>
                        <td className="is-strong">
                          {isNe ? (t.planets.names[planet.name as keyof typeof t.planets.names] || planet.name) : planet.name}
                        </td>
                        <td>
                          <span className="badge badge-gold">
                            {isNe ? (t.zodiac.signs[planet.sign as keyof typeof t.zodiac.signs] || planet.sign) : planet.sign}
                          </span>
                        </td>
                        <td className="transit-degree">{deg(planet.degree_in_sign)}</td>
                        <td>
                          <span className="stacked-cell">
                            <span>{t.transits.house.replace("{house}", num(planet.house_from_lagna))}</span>
                            <span className="stacked-cell-sub">{houseLabels(isNe)[planet.house_from_lagna - 1]}</span>
                          </span>
                        </td>
                        <td className="is-gold">
                          <span className="stacked-cell">
                            <span>{t.transits.house.replace("{house}", num(planet.house_from_moon))}</span>
                            <span className="stacked-cell-sub">{houseLabels(isNe)[planet.house_from_moon - 1]}</span>
                          </span>
                        </td>
                        <td>
                          {planet.retrograde ? (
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
            )}
          </div>

          {/* Upcoming ingresses and stations */}
          <div className="card timing-card timing-column">
            <div>
              <h3 className="timing-section-title">{t.transits.upcomingChanges}</h3>
              <p className="timing-subtitle">{t.transits.upcomingDesc}</p>
            </div>

            {windowLoading && (
              <div className="timing-column" role="status" aria-busy="true">
                <span className="sr-only">{t.common.loading}</span>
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
                    <p className="timing-small">{t.transits.noChanges}</p>
                  )}
                  <div className="timing-column">
                    {events.map((e, idx) => (
                      <div key={`${e.planet}-${e.date}-${idx}`} className="event-row">
                        <span className="event-row-main">
                          <strong>
                            {isNe
                              ? t.planets.names[e.planet as keyof typeof t.planets.names] || e.planet
                              : e.planet}
                          </strong>{" "}
                          {e.event_type === "ingress" && e.sign_to
                            ? t.transits.entersSign.replace("{sign}", isNe ? (t.zodiac.signs[e.sign_to as keyof typeof t.zodiac.signs] || e.sign_to) : e.sign_to)
                            : e.direction === "retrograde"
                              ? t.transits.turnsRetrograde
                              : t.transits.turnsDirect}
                          {e.house_from_moon ? (
                            <span className="timing-muted">
                              {" · "}
                              {t.transits.fromMoonHouse.replace("{house}", num(e.house_from_moon))}
                              {" · "}
                              {houseLabels(isNe)[e.house_from_moon - 1]}
                            </span>
                          ) : null}
                        </span>
                        <span className="timing-date">
                          {fmtDate(e.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {nextChandra && (
                    <p className="timing-small">
                      {t.transits.chandrashtama.replace("{start}", fmtDate(nextChandra.start_date)).replace("{end}", fmtDate(nextChandra.end_date))}
                    </p>
                  )}
                </>
              );
            })()}
          </div>

          {/* Dated Sade Sati periods and double-transit windows */}
          <div className="card timing-card timing-column-lg">
            <div>
              <h3 className="timing-section-title">{t.transits.periodsTitle}</h3>
              <p className="timing-subtitle">{t.transits.periodsDesc}</p>
            </div>

            {scanLoading && (
              <div className="timing-column" role="status" aria-busy="true">
                <span className="sr-only">{t.common.loading}</span>
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} width="100%" height="32px" />
                ))}
              </div>
            )}

            {scanError && <ErrorRetryState message={scanError} onRetry={loadScan} />}

            {scan && !scanLoading && (
              <>
                <div className="timing-column">
                  {scan.sade_sati_periods.length === 0 && (
                    <p className="timing-small">{t.transits.noSadeSatiWindow}</p>
                  )}
                  {scan.sade_sati_periods.map((p, idx) => {
                    const today = new Date().toISOString().split("T")[0];
                    const isCurrent = p.start <= today && today <= p.end;
                    return (
                      <div
                        key={`${p.phase}-${p.start}-${idx}`}
                        className={`event-row${isCurrent ? " is-current" : ""}`}
                      >
                        <span className="event-row-main">
                          {formatSadeSatiPhase(p.phase, sadePhaseLabels)} · {lang === "ne" ? (t.zodiac.signs[p.saturn_sign as keyof typeof t.zodiac.signs] || p.saturn_sign) : p.saturn_sign}
                          {isCurrent && <span className="badge badge-gold">{t.transits.now}</span>}
                        </span>
                        <span className="timing-date">
                          {fmtDate(p.start)} → {fmtDate(p.end)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {scan.double_transit_windows.length > 0 && (
                  <div className="timing-column">
                    <h4 className="timing-section-title">{t.transits.doubleWindows}</h4>
                    {scan.double_transit_windows.map((w, idx) => {
                      const today = new Date().toISOString().split("T")[0];
                      const isCurrent = w.start <= today && today <= w.end;
                      return (
                        <div
                          key={`${w.start}-${idx}`}
                          className={`event-row${isCurrent ? " is-current" : ""}`}
                        >
                          <span className="event-row-main">
                            {t.transits.houses.replace("{houses}", w.houses.map((h) => num(h)).join(", "))}
                            {isCurrent && <span className="badge badge-gold">{t.transits.now}</span>}
                          </span>
                          <span className="timing-date">
                            {fmtDate(w.start)} → {fmtDate(w.end)}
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
