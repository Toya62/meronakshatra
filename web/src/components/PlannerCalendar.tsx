"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import {
  buildCalendarDayAiContext,
  fetchPlannerDay,
  fetchPlannerMonth,
  formatLongDate,
  formatMonthTitle,
  formatShortDate,
  localTodayIso,
  monthStartOffset,
  PlannerDay,
  PlannerMonth,
  PlannerMonthEvent,
  shiftMonth,
} from "@/lib/planner";
import {
  BandGlyph,
  DayDetailBody,
  DaySkeleton,
  fillTemplate,
  PlannerError,
  useBandLabel,
} from "@/components/PlannerShared";

interface Props {
  birthData: BirthDataInput;
  hasChart: boolean;
  onAsk: (question: string, context: string) => void;
}

function monthEventText(ev: PlannerMonthEvent, isNe: boolean, t: ReturnType<typeof useLanguage>["t"]): string {
  if (ev.kind === "dasha") {
    const level =
      ev.level === "mahadasha" ? t.planner.calendar.levelMahadasha : t.planner.calendar.levelAntardasha;
    return fillTemplate(t.planner.calendar.eventDasha, {
      level,
      lord: (isNe ? ev.lord_ne : ev.lord) ?? "",
    });
  }
  // Ingress events carry their own planet name and both localized titles.
  return isNe ? ev.title_ne : ev.title_en;
}

export const PlannerCalendar: React.FC<Props> = ({ birthData, hasChart, onAsk }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const bandLabel = useBandLabel();
  const todayIso = useMemo(() => localTodayIso(), []);
  const [view, setView] = useState(() => {
    const [y, m] = todayIso.split("-").map((n) => parseInt(n, 10));
    return { year: y, month: m };
  });
  const [month, setMonth] = useState<PlannerMonth | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [detailDay, setDetailDay] = useState<PlannerDay | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const birthKey = getBirthKey(hasChart ? birthData : undefined);
  const monthSeq = useRef(0);
  const detailSeq = useRef(0);

  useEffect(() => {
    if (!hasChart) return;
    const seq = ++monthSeq.current;
    setLoading(true);
    setError(null);
    setMonth(null);
    fetchPlannerMonth(birthData, view.year, view.month)
      .then(({ month: data }) => {
        if (seq !== monthSeq.current) return;
        setMonth(data);
      })
      .catch((e: unknown) => {
        if (seq !== monthSeq.current) return;
        setError(e instanceof Error ? e.message : t.planner.calendar.loadError);
      })
      .finally(() => {
        if (seq === monthSeq.current) setLoading(false);
      });
  }, [birthKey, view.year, view.month, reload, hasChart, birthData, t.planner.calendar.loadError]);

  const openDay = useCallback(
    (date: string) => {
      setSelectedDate(date);
      setDetailDay(null);
      setDetailError(null);
      setDetailLoading(true);
      const seq = ++detailSeq.current;
      fetchPlannerDay(birthData, date)
        .then(({ day }) => {
          if (seq !== detailSeq.current) return;
          setDetailDay(day);
        })
        .catch((e: unknown) => {
          if (seq !== detailSeq.current) return;
          setDetailError(e instanceof Error ? e.message : t.planner.loadError);
        })
        .finally(() => {
          if (seq === detailSeq.current) setDetailLoading(false);
        });
    },
    [birthData, t.planner.loadError],
  );

  const closeDetail = useCallback(() => {
    detailSeq.current += 1;
    setSelectedDate(null);
    setDetailDay(null);
    setDetailError(null);
    setDetailLoading(false);
  }, []);

  // Escape closes the phone sheet.
  useEffect(() => {
    if (!selectedDate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDetail();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedDate, closeDetail]);

  const moveMonth = (delta: number) => {
    const next = shiftMonth(view.year, view.month, delta);
    if (next.year < 1900 || next.year > 2100) return;
    closeDetail();
    setView(next);
  };

  const eventsByDate = useMemo(() => {
    const map = new Map<string, PlannerMonthEvent[]>();
    for (const ev of month?.events ?? []) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [month]);

  if (!hasChart) return null;

  const offset = monthStartOffset(view.year, view.month);
  const firstDay = month?.days[0];
  const lastDay = month?.days[month.days.length - 1];

  const detailQuestion = detailDay
    ? fillTemplate(t.planner.askDayQuestion, { date: detailDay.date })
    : "";
  const detailContext = detailDay ? buildCalendarDayAiContext(detailDay, lang) : "";

  const renderDetail = () => {
    if (!selectedDate) {
      return <p className="planner-hint">{t.planner.calendar.emptyHint}</p>;
    }
    return (
      <>
        <div className="calendar-detail-head">
          <div>
            <h2 className="calendar-detail-title">{formatLongDate(selectedDate, lang)}</h2>
            {detailDay && (
              <p className="calendar-detail-sub">
                BS {isNe ? detailDay.bs_date.formatted_ne : detailDay.bs_date.formatted}
              </p>
            )}
          </div>
          <button
            type="button"
            className="planner-icon-btn calendar-detail-close"
            onClick={closeDetail}
            aria-label={t.planner.calendar.closeDetail}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {detailLoading && <DaySkeleton label={t.planner.loading} />}
        {detailError && !detailLoading && (
          <PlannerError
            message={`${t.planner.loadError} ${detailError}`}
            onRetry={() => openDay(selectedDate)}
            retryLabel={t.planner.retry}
          />
        )}
        {detailDay && !detailLoading && !detailError && (
          <DayDetailBody
            day={detailDay}
            compactFactors
            onAsk={() => onAsk(detailQuestion, detailContext)}
          />
        )}
      </>
    );
  };

  return (
    <div className="planner-page">
      <div className="planner-head">
        <div className="planner-head-copy">
          <p className="planner-kicker">{t.planner.eyebrow}</p>
          <h1 className="planner-title">{t.planner.calendar.title}</h1>
          <p className="planner-sub">{t.planner.calendar.subtitle}</p>
        </div>
      </div>

      <div className={`calendar-layout${selectedDate ? " has-selection" : ""}`}>
        <section className="calendar-card" aria-label={formatMonthTitle(view.year, view.month, lang)}>
          <div className="calendar-head">
            <div>
              <h2 className="calendar-month">{formatMonthTitle(view.year, view.month, lang)}</h2>
              {firstDay && lastDay && (
                <p className="calendar-sub">
                  BS {isNe ? firstDay.bs_formatted_ne : firstDay.bs_formatted} -{" "}
                  {isNe ? lastDay.bs_formatted_ne : lastDay.bs_formatted}
                </p>
              )}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="planner-icon-btn"
                onClick={() => moveMonth(-1)}
                aria-label={t.planner.calendar.prevMonth}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="planner-icon-btn"
                onClick={() => moveMonth(1)}
                aria-label={t.planner.calendar.nextMonth}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="planner-hint" style={{ marginBottom: 10 }}>
            {t.planner.calendar.selectDayHint}
          </p>

          {error && !loading && (
            <PlannerError
              message={`${t.planner.calendar.loadError} ${error}`}
              onRetry={() => setReload((n) => n + 1)}
              retryLabel={t.planner.calendar.retry}
            />
          )}

          {loading && (
            <div className="planner-skeleton" style={{ minHeight: 340 }} role="status" aria-live="polite">
              <span className="planner-visually-hidden">{t.planner.calendar.loading}</span>
            </div>
          )}

          {!loading && !error && month && (
            <>
              <div className="calendar-grid" role="grid" aria-label={formatMonthTitle(view.year, view.month, lang)}>
                {t.planner.weekdaysShort.map((wd) => (
                  <div key={wd} className="calendar-weekday" role="columnheader">
                    {wd}
                  </div>
                ))}
                {Array.from({ length: offset }).map((_, i) => (
                  <div key={`blank-${i}`} className="calendar-blank" aria-hidden="true" />
                ))}
                {month.days.map((d) => {
                  const isToday = d.date === todayIso;
                  const isSelected = d.date === selectedDate;
                  const events = eventsByDate.get(d.date) ?? [];
                  return (
                    <button
                      key={d.date}
                      type="button"
                      className={`cal-cell band-${d.band}${isToday ? " is-today" : ""}${
                        isSelected ? " is-selected" : ""
                      }`}
                      onClick={() => openDay(d.date)}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={fillTemplate(t.planner.calendar.dayAria, {
                        date: formatShortDate(d.date, lang),
                        score: d.score,
                        band: bandLabel(d.band),
                      })}
                    >
                      <span className="cal-cell-top">
                        <span className="cal-daynum">{isNe ? d.bs_day : d.day}</span>
                        {isToday && <span className="cal-today-tag">{t.planner.calendar.today}</span>}
                      </span>
                      <span className="cal-score" aria-hidden="true">
                        {d.score}
                      </span>
                      <span className="cal-cell-foot" aria-hidden="true">
                        <BandGlyph band={d.band} />
                        {events.length > 0 && <span className="cal-event-dot" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="calendar-legend" aria-label={t.planner.calendar.legend}>
                <span className="calendar-legend-item">
                  <span className="legend-swatch band-high" aria-hidden="true" />
                  {t.planner.calendar.legendHigh}
                </span>
                <span className="calendar-legend-item">
                  <span className="legend-swatch band-steady" aria-hidden="true" />
                  {t.planner.calendar.legendSteady}
                </span>
                <span className="calendar-legend-item">
                  <span className="legend-swatch band-careful" aria-hidden="true" />
                  {t.planner.calendar.legendCareful}
                </span>
                <span className="calendar-legend-item">
                  <span className="cal-event-dot" aria-hidden="true" />
                  {t.planner.calendar.eventsTitle}
                </span>
                <span className="planner-hint" style={{ flexBasis: "100%" }}>
                  {t.planner.calendar.legendCue}
                </span>
              </div>

              <div className="calendar-events">
                <h3>{t.planner.calendar.eventsTitle}</h3>
                {month.events.length === 0 ? (
                  <p className="planner-hint">{t.planner.calendar.noEvents}</p>
                ) : (
                  <ul className="event-list">
                    {month.events.map((ev, i) => (
                      <li key={`${ev.date}-${ev.kind}-${i}`} className="event-row">
                        <span className="event-date">{formatShortDate(ev.date, lang)}</span>
                        <span>
                          <span className="event-kind">
                            {ev.kind === "dasha"
                              ? ev.level === "mahadasha"
                                ? t.planner.calendar.levelMahadasha
                                : t.planner.calendar.levelAntardasha
                              : t.planner.calendar.eventKindIngress}
                          </span>
                          {monthEventText(ev, isNe, t)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        <div
          className="calendar-backdrop"
          aria-hidden="true"
          onClick={closeDetail}
        />
        <aside className="calendar-detail" aria-label={t.planner.calendar.detailTitle}>
          {renderDetail()}
        </aside>
      </div>
    </div>
  );
};
