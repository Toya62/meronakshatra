"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, MessageCircle, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { fetchChartInsight } from "@/lib/api";
import { buildInsightAiContext } from "@/lib/chartInsight";
import { BirthDataInput, ChartInsight, getBirthKey } from "@/lib/types";

interface Props {
  birthData: BirthDataInput;
  /** Only fetch when a chart exists for this birth data. */
  enabled: boolean;
  onAsk: (question: string, context: string) => void;
  onOpenPlanner: () => void;
}

const insightCache = new Map<string, ChartInsight>();

function insightKey(birth: BirthDataInput): string {
  return `${getBirthKey(birth)}|${birth.ayanamsa || ""}|${birth.house_system || ""}`;
}

/**
 * Short deterministic opening reading shown at the top of the Kundali
 * overview. The copy comes from the computed chart (Lagna, Moon, Sun, dasha,
 * strongest yoga), never from a language model, so it loads fast and stays
 * true to the placements.
 */
export const ChartInsightCard: React.FC<Props> = ({ birthData, enabled, onAsk, onOpenPlanner }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const key = insightKey(birthData);
  const [insight, setInsight] = useState<ChartInsight | null>(() => insightCache.get(key) ?? null);
  const [loading, setLoading] = useState<boolean>(() => !insightCache.get(key));
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const cached = insightCache.get(key);
    if (cached && reload === 0) {
      setInsight(cached);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    setInsight(cached ?? null);
    fetchChartInsight(birthData, controller.signal)
      .then((data) => {
        if (!active) return;
        insightCache.set(key, data);
        setInsight(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : t.insight.loadError);
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
    // birthData identity changes on every render in some parents; key captures it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, reload]);

  if (!enabled) return null;

  if (loading && !insight) {
    return (
      <section className="tg-insight tg-insight-skeleton" role="status" aria-live="polite" aria-label={t.insight.loading}>
        <div className="tg-skeleton-line is-short" />
        <div className="tg-skeleton-line is-title" />
        <div className="tg-skeleton-line is-wide" />
        <div className="tg-skeleton-tiles" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        <span className="planner-visually-hidden">{t.insight.loading}</span>
      </section>
    );
  }

  if (error && !insight) {
    return (
      <section className="tg-insight tg-insight-error" role="alert">
        <p className="tg-eyebrow">{t.insight.eyebrow}</p>
        <p className="tg-insight-error-text">{t.insight.loadError}</p>
        <button type="button" className="tg-btn tg-btn-ghost" onClick={() => setReload((n) => n + 1)}>
          <RefreshCw size={15} aria-hidden="true" />
          {t.insight.retry}
        </button>
      </section>
    );
  }

  if (!insight) return null;

  const headline = isNe ? insight.headline_ne : insight.headline_en;
  const hook = isNe ? insight.hook_ne : insight.hook_en;
  const chapter = isNe ? insight.chapter_ne : insight.chapter_en;
  const ask = isNe ? insight.ask_ne : insight.ask_en;
  const basis = isNe ? insight.basis_ne : insight.basis_en;
  const yoga = insight.signature_yoga;

  return (
    <section className="tg-insight" aria-labelledby="chart-insight-title">
      <div className="tg-insight-glow" aria-hidden="true" />
      <p className="tg-eyebrow">{t.insight.eyebrow}</p>
      <h2 id="chart-insight-title" className="tg-insight-headline">
        {headline}
      </h2>
      <p className="tg-insight-hook">{hook}</p>

      <p className="tg-insight-chapter">
        <span>{t.insight.chapterLabel}</span>
        {chapter}
      </p>

      <dl className="tg-insight-signals" aria-label={t.insight.signalsLabel}>
        {insight.signals.map((signal) => (
          <div key={signal.key} className={`tg-signal is-${signal.key}`}>
            <dt>{isNe ? signal.label_ne : signal.label_en}</dt>
            <dd>
              <strong>{isNe ? signal.value_ne : signal.value_en}</strong>
              <span>{isNe ? signal.note_ne : signal.note_en}</span>
            </dd>
          </div>
        ))}
      </dl>

      {yoga && (
        <div className="tg-insight-yoga">
          <span className="tg-insight-yoga-tag">{t.insight.yogaLabel}</span>
          <div>
            <strong>{isNe ? yoga.name_ne : yoga.name_en}</strong>
            <p>{isNe ? yoga.note_ne : yoga.note_en}</p>
          </div>
        </div>
      )}

      <div className="tg-insight-actions">
        <button type="button" className="tg-btn tg-btn-primary" onClick={() => onAsk(ask, buildInsightAiContext(insight, lang))}>
          <MessageCircle size={16} aria-hidden="true" />
          {t.insight.askCta}
        </button>
        <button type="button" className="tg-btn tg-btn-ghost" onClick={onOpenPlanner}>
          <CalendarDays size={16} aria-hidden="true" />
          {t.insight.plannerCta}
        </button>
      </div>

      {basis && <p className="tg-insight-basis">{basis}</p>}
    </section>
  );
};
