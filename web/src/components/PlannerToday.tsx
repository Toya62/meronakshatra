"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronRight, MessageCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import {
  buildDayAiContext,
  fetchPlannerDay,
  formatLongDate,
  PlannerDay,
} from "@/lib/planner";
import {
  fillTemplate,
  BandGlyph,
  DayNotes,
  DaySkeleton,
  FactorBreakdown,
  PanchangaStrip,
  PlannerError,
  ScoreRing,
  TransitList,
  useBandLabel,
  WindowGroup,
} from "@/components/PlannerShared";

interface Props {
  birthData: BirthDataInput;
  hasChart: boolean;
  onAsk: (question: string, context: string) => void;
  onNavigateTiming: () => void;
}

export const PlannerToday: React.FC<Props> = ({
  birthData,
  hasChart,
  onAsk,
  onNavigateTiming,
}) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const bandLabel = useBandLabel();
  const [day, setDay] = useState<PlannerDay | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const birthKey = getBirthKey(hasChart ? birthData : undefined);

  const load = useCallback(
    async (force: boolean) => {
      if (!hasChart) return;
      setLoading(true);
      setError(null);
      try {
        const { day: data } = await fetchPlannerDay(birthData, null, { force });
        setDay(data);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : t.planner.loadError);
      } finally {
        setLoading(false);
      }
    },
    [birthData, hasChart, t.planner.loadError],
  );

  useEffect(() => {
    setDay(null);
    void load(reload > 0);
    // The reload counter is the only retry trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthKey, reload]);

  if (!hasChart) {
    return null;
  }

  if (loading && !day) {
    return (
      <div className="planner-page">
        <div className="planner-head">
          <div className="planner-head-copy">
            <p className="planner-kicker">{t.planner.eyebrow}</p>
            <h1 className="planner-title">{t.planner.loading}</h1>
          </div>
        </div>
        <div className="planner-grid">
          <div className="planner-col">
            <DaySkeleton label={t.planner.loading} />
            <DaySkeleton label={t.planner.factorsTitle} />
          </div>
          <div className="planner-col">
            <DaySkeleton label={t.planner.bestWindows} />
            <DaySkeleton label={t.planner.transitsTitle} />
          </div>
        </div>
      </div>
    );
  }

  if (error && !day) {
    return (
      <div className="planner-page">
        <div className="planner-head">
          <div className="planner-head-copy">
            <p className="planner-kicker">{t.planner.eyebrow}</p>
            <h1 className="planner-title">{t.planner.workspaceName}</h1>
          </div>
        </div>
        <PlannerError
          message={`${t.planner.loadError} ${error}`}
          onRetry={() => setReload((n) => n + 1)}
          retryLabel={t.planner.retry}
        />
      </div>
    );
  }

  if (!day) return null;

  const d = day.dasha;
  const md = isNe ? d.mahadasha_ne : d.mahadasha;
  const ad = isNe ? d.antardasha_ne : d.antardasha;
  const context = buildDayAiContext(day, lang);
  const question = fillTemplate(t.planner.askTodayQuestion, { date: day.date });
  const tithi = isNe ? day.panchanga.tithi_ne : day.panchanga.tithi_en;
  const nakshatra = isNe ? day.panchanga.nakshatra_ne : day.panchanga.nakshatra_en;
  const moonSign = isNe ? day.moon.sign_ne : day.moon.sign;

  return (
    <div className="planner-page">
      <div className="planner-head">
        <div className="planner-head-copy">
          <p className="planner-kicker">
            {t.planner.eyebrow} · {isNe ? day.weekday.ne : day.weekday.en}
          </p>
          <h1 className="planner-title">{formatLongDate(day.date, lang)}</h1>
          <div className="planner-chips" style={{ marginTop: 12 }}>
            <span className="planner-chip">
              BS <strong>{isNe ? day.bs_date.formatted_ne : day.bs_date.formatted}</strong>
            </span>
            <span className="planner-chip">
              {t.planner.tithi} <strong>{tithi}</strong>
            </span>
            <span className="planner-chip">
              {t.planner.moonNakshatra}{" "}
              <strong>
                {fillTemplate(t.planner.moonNakshatraValue, { name: nakshatra, pada: num(day.panchanga.pada) })}
              </strong>
            </span>
            <span className="planner-chip">
              {t.planner.moonSign} <strong>{moonSign}</strong>
            </span>
            <span className="planner-chip is-accent">
              {t.planner.mahadasha} <strong>{md}</strong> · {t.planner.antardasha} <strong>{ad}</strong>
            </span>
            <button type="button" className="planner-chip" onClick={onNavigateTiming}>
              {t.planner.dashaLink}
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="planner-chips">
          <button
            type="button"
            className="planner-btn is-primary"
            onClick={() => onAsk(question, context)}
          >
            <MessageCircle size={16} aria-hidden="true" />
            {t.planner.askToday}
          </button>
        </div>
      </div>

      {loading && day && (
        <p className="planner-hint" role="status" aria-live="polite">
          {t.common.loading}
        </p>
      )}
      {error && day && (
        <PlannerError
          message={error}
          onRetry={() => setReload((n) => n + 1)}
          retryLabel={t.planner.retry}
        />
      )}

      <div className="planner-grid">
        <div className="planner-col">
          <section className="score-card" aria-label={t.planner.scoreLabel}>
            <ScoreRing score={day.score} label={t.planner.scoreLabel} />
            <div className="score-meta">
              <span className="planner-eyebrow" style={{ marginBottom: 0 }}>
                {t.planner.scoreLabel}
              </span>
              <div className="score-band-row">
                <span
                  className={`score-band${
                    day.band === "steady" ? " is-steady" : day.band === "careful" ? " is-careful" : ""
                  }`}
                >
                  <BandGlyph band={day.band} />
                  {bandLabel(day.band)}
                </span>
              </div>
              <div>
                <span className="planner-eyebrow" style={{ marginBottom: 4 }}>
                  {t.planner.focusLabel}
                </span>
                <p className="score-focus">{isNe ? day.focus.ne : day.focus.en}</p>
              </div>
              <p className="planner-hint">{t.planner.scoreHint}</p>
            </div>
          </section>

          <FactorBreakdown factors={day.factors} />
          <DayNotes notes={day.notes} notesNe={day.notes_ne} />
          <section className="planner-card" aria-label={t.planner.transitsTitle}>
            <TransitList day={day} />
          </section>
        </div>

        <div className="planner-col">
          <section className="planner-card" aria-label={`${t.planner.bestWindows} / ${t.planner.avoidWindows}`}>
            <WindowGroup kind="best" windows={day.best_windows} />
            <WindowGroup kind="avoid" windows={day.avoid_windows} />
          </section>
        </div>
      </div>

      <PanchangaStrip day={day} />
    </div>
  );
};
