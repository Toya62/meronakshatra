"use client";

import React, { useState, useEffect } from "react";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { BirthDataInput, SadeSatiScanReport, TransitReport, TransitWindowReport } from "@/lib/types";
import { fetchSadeSatiScan, fetchTransits, fetchTransitWindow } from "@/lib/api";
import { Skeleton } from "@/components/Skeleton";
import { Compass, AlertTriangle, ShieldCheck, Sparkles, Calendar } from "lucide-react";
import { houseLabels } from "@/lib/houseLabels";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  birth: BirthDataInput;
  onNavigateToChart?: () => void;
  initialReport?: TransitReport | null;
  initialScan?: SadeSatiScanReport | null;
  transitDate?: string;
  onTransitDateChange?: (date: string) => void;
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

export const TransitsView: React.FC<Props> = ({ birth, initialReport, initialScan, transitDate: controlledDate, onTransitDateChange }) => {
  const { t, lang, num, deg } = useLanguage();
  const [internalDate, setInternalDate] = useState(() => new Date().toISOString().split("T")[0]);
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
    if (!initialScan) loadScan();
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
    if (initialReport && transitDate === todayStr && !report) {
      setReport(initialReport);
      return;
    }
    loadTransits(transitDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        <div className="timing-column-lg">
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

      {error && <ErrorRetryState message={error} onRetry={loadTransits} />}

      {report && !loading && (
        <>
          {/* Key Indicators Grid */}
          <div className="timing-grid-wide">
            {/* Sade Sati Card */}
            <div className="card timing-card">
              <div className="timing-row-between">
                <span className="timing-muted">{t.transits.saturnTransit}</span>
                {report.sade_sati.is_active ? (
                  <span className="badge badge-rose">
                    <AlertTriangle size={11} aria-hidden="true" /> {t.transits.active}
                  </span>
                ) : (
                  <span className="badge badge-emerald">
                    <ShieldCheck size={11} aria-hidden="true" /> {t.transits.inactive}
                  </span>
                )}
              </div>

              <h3 className="current-period-lord">
                {report.sade_sati.is_active ? report.sade_sati.phase : t.transits.noCycle}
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
              {sadePeriod && (
                <p className="timing-date sade-period">
                  {t.transits.period}: {num(sadePeriod.start)} → {num(sadePeriod.end)}
                </p>
              )}

              {(report.sade_sati.is_ashtama_shani || report.sade_sati.is_kantaka_shani) && (
                <div className="timing-badge-row">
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
            <div className="card timing-card">
              <div className="timing-row-between">
                <span className="timing-muted">{t.transits.doubleTransit}</span>
                <span className="badge badge-gold">
                  <Sparkles size={11} aria-hidden="true" /> {t.transits.auspicious}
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
                      ? t.transits.runningUntil.replace("{date}", num(next.end))
                      : t.transits.nextWindow.replace("{start}", num(next.start)).replace("{end}", num(next.end))}
                  </p>
                );
              })()}
            </div>
          </div>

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
                        {inHouse.map((p) => `${PLANET_ABBR[p.name] || p.name}${p.retrograde ? "℞" : ""}`).join(" ")}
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
            <p className="timing-muted">{t.transits.doubleTransitRing}</p>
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
              <div className="timing-column">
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
                          {num(e.date.slice(0, 10))}
                        </span>
                      </div>
                    ))}
                  </div>
                  {nextChandra && (
                    <p className="timing-small">
                      {t.transits.chandrashtama.replace("{start}", num(nextChandra.start_date.slice(0, 10))).replace("{end}", num(nextChandra.end_date.slice(0, 10)))}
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
              <div className="timing-column">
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
                          {p.phase} · {lang === "ne" ? (t.zodiac.signs[p.saturn_sign as keyof typeof t.zodiac.signs] || p.saturn_sign) : p.saturn_sign}
                          {isCurrent && <span className="badge badge-gold">{t.transits.now}</span>}
                        </span>
                        <span className="timing-date">
                          {num(p.start)} → {num(p.end)}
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
