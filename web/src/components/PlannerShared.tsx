"use client";

import React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  Clock3,
  Compass,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { PlannerBand, PlannerDay, PlannerFactor, PlannerWindow } from "@/lib/planner";

export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

export function useBandLabel(): (band: PlannerBand) => string {
  const { t } = useLanguage();
  return (band: PlannerBand) => {
    if (band === "high") return t.planner.bandHigh;
    if (band === "steady") return t.planner.bandSteady;
    return t.planner.bandCareful;
  };
}

export const ScoreRing: React.FC<{ score: number; size?: number; label: string }> = ({
  score,
  size = 128,
  label,
}) => {
  const { num } = useLanguage();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = 54;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return (
    <div
      className="score-ring"
      role="img"
      aria-label={`${label}: ${clamped}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 128 128" width={size} height={size} aria-hidden="true">
        <circle className="score-ring-track" cx="64" cy="64" r={r} />
        <circle
          className="score-ring-arc"
          cx="64"
          cy="64"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-ring-centre">
        <span className="score-ring-num">{num(clamped)}</span>
      </div>
    </div>
  );
};

export const FactorRows: React.FC<{ factors: PlannerFactor[] }> = ({ factors }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  return (
    <ul className="factor-list" style={{ padding: "0 20px 18px" }}>
      {factors.map((f) => {
        const pct = f.max_points > 0 ? Math.max(0, Math.min(100, (f.points / f.max_points) * 100)) : 0;
        const polarityLabel =
          f.polarity === "positive"
            ? t.planner.positive
            : f.polarity === "neutral"
              ? t.planner.neutral
              : t.planner.negative;
        return (
          <li key={f.key} className="factor-row">
            <span className="factor-name">{isNe ? f.title_ne : f.title_en}</span>
            <span className="factor-points">
              {fillTemplate(t.planner.points, {
                points: num(f.points),
                max: num(f.max_points),
              })}
            </span>
            <div
              className={`factor-bar${f.polarity === "neutral" ? " is-neutral" : ""}${
                f.polarity === "negative" ? " is-negative" : ""
              }`}
              role="presentation"
            >
              <span style={{ width: `${pct}%` }} />
            </div>
            <p className="factor-detail">
              <span className="factor-polarity">{polarityLabel}</span>
              {isNe ? f.detail_ne : f.detail_en}
            </p>
          </li>
        );
      })}
    </ul>
  );
};

export const FactorBreakdown: React.FC<{ factors: PlannerFactor[]; defaultOpen?: boolean }> = ({
  factors,
  defaultOpen = false,
}) => {
  const { t } = useLanguage();
  return (
    <details className="factors" open={defaultOpen || undefined}>
      <summary>
        <span>{t.planner.factorsTitle}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <FactorRows factors={factors} />
    </details>
  );
};

export const WindowGroup: React.FC<{
  kind: "best" | "avoid";
  windows: PlannerWindow[];
}> = ({ kind, windows }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const isAvoid = kind === "avoid";
  const Icon = isAvoid ? ShieldAlert : Clock3;
  return (
    <div className="window-group">
      <span className="planner-eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
        <Icon size={14} aria-hidden="true" />
        {isAvoid ? t.planner.avoidWindows : t.planner.bestWindows}
      </span>
      <p className="planner-hint">{isAvoid ? t.planner.avoidWindowsHint : t.planner.bestWindowsHint}</p>
      {windows.length === 0 ? (
        <p className="window-empty">{t.planner.notesTitle}: -</p>
      ) : (
        <ul className="window-list">
          {windows.map((w) => (
            <li key={w.id} className={`window-row${isAvoid ? " is-avoid" : ""}`}>
              <span className="window-time">
                {w.start}
                <span aria-hidden="true"> - </span>
                <span className="planner-visually-hidden"> to </span>
                {w.end}
              </span>
              <span className="window-label">{isNe ? w.label_ne : w.label_en}</span>
              <p className="window-basis">
                <strong>{t.planner.basis}: </strong>
                {isNe ? w.basis_ne : w.basis_en}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const TransitList: React.FC<{ day: PlannerDay }> = ({ day }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  return (
    <>
      <div className="planner-card-head" style={{ marginBottom: 8 }}>
        <h2 className="planner-card-title">{t.planner.transitsTitle}</h2>
        <Compass size={18} aria-hidden="true" style={{ color: "var(--text-mid)" }} />
      </div>
      <p className="planner-hint" style={{ marginBottom: 12 }}>
        {t.planner.transitsHint}
      </p>
      <ul className="transit-list">
        {day.transits.map((tr) => (
          <li key={tr.planet} className={`transit-row${tr.favorable ? " is-favorable" : ""}`}>
            <span className="transit-marker" aria-hidden="true">
              {tr.favorable ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            </span>
            <div className="transit-head">
              <span className="transit-planet">
                {isNe ? tr.planet_ne : tr.planet} · {isNe ? tr.sign_ne : tr.sign}
              </span>
              <span className="transit-pos tabular">
                {t.common.house} {tr.house_from_moon}
              </span>
            </div>
            <p className="transit-text">{isNe ? tr.text_ne : tr.text_en}</p>
          </li>
        ))}
      </ul>
    </>
  );
};

export const PanchangaStrip: React.FC<{ day: PlannerDay }> = ({ day }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const p = day.panchanga;
  const cells: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: t.planner.tithi, value: isNe ? p.tithi_ne : p.tithi_en },
    {
      label: t.planner.nakshatra,
      value: fillTemplate(t.planner.moonNakshatraValue, {
        name: isNe ? p.nakshatra_ne : p.nakshatra_en,
        pada: num(p.pada),
      }),
    },
    { label: t.planner.yoga, value: isNe ? p.yoga_ne : p.yoga_en },
    { label: t.planner.karana, value: isNe ? p.karana_ne : p.karana_en },
    { label: t.planner.vara, value: `${isNe ? p.vara_ne : p.vara_en} (${isNe ? p.vara_lord_ne : p.vara_lord})` },
    { label: t.planner.sunrise, value: p.sunrise ?? "-", mono: true },
    { label: t.planner.sunset, value: p.sunset ?? "-", mono: true },
    { label: t.planner.moonSign, value: isNe ? day.moon.sign_ne : day.moon.sign },
  ];
  return (
    <section className="planner-card" aria-label={t.planner.panchangaTitle}>
      <div className="planner-card-head" style={{ marginBottom: 10 }}>
        <h2 className="planner-card-title">{t.planner.panchangaTitle}</h2>
      </div>
      <dl className="panchanga-strip">
        {cells.map((cell) => (
          <div key={cell.label} className="panchanga-cell">
            <dt>{cell.label}</dt>
            <dd className={cell.mono ? "tabular" : undefined}>{cell.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export const DayNotes: React.FC<{ notes: string[]; notesNe?: string[] }> = ({ notes, notesNe }) => {
  const { t, lang } = useLanguage();
  if (notes.length === 0) return null;
  const items = lang === "ne" && notesNe && notesNe.length === notes.length ? notesNe : notes;
  return (
    <div className="planner-card" style={{ borderColor: "var(--border-card)" }}>
      <span className="planner-eyebrow">{t.planner.notesTitle}</span>
      <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: "0.9rem", color: "var(--text-mid)", lineHeight: 1.5 }}>
        {items.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </div>
  );
};

/**
 * Full day readout shared by the Calendar detail panel and the mobile sheet.
 * It shows the same computed data as the Today screen for the chosen date.
 */
export const DayDetailBody: React.FC<{
  day: PlannerDay;
  onAsk?: () => void;
  compactFactors?: boolean;
}> = ({ day, onAsk, compactFactors = false }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const bandLabel = useBandLabel();
  return (
    <div className="day-detail-body">
      <div className="day-detail-score-row">
        <div className="day-detail-score">
          <b>{num(day.score)}</b>
          <span>{t.planner.scoreOutOf}</span>
        </div>
        <span className={`score-band${day.band === "steady" ? " is-steady" : day.band === "careful" ? " is-careful" : ""}`}>
          <BandGlyph band={day.band} />
          {bandLabel(day.band)}
        </span>
      </div>
      <p className="day-detail-focus">{isNe ? day.focus.ne : day.focus.en}</p>

      <div>
        <h3 className="day-detail-section-title">{t.planner.factorsTitle}</h3>
        {compactFactors ? (
          <div className="factors" style={{ border: 0, borderRadius: 0 }}>
            <FactorRows factors={day.factors} />
          </div>
        ) : (
          <FactorBreakdown factors={day.factors} />
        )}
      </div>

      <div className="planner-card" style={{ padding: 14, borderColor: "var(--border-subtle)" }}>
        <WindowGroup kind="best" windows={day.best_windows} />
        <WindowGroup kind="avoid" windows={day.avoid_windows} />
      </div>

      <div>
        <h3 className="day-detail-section-title">{t.planner.transitsTitle}</h3>
        <TransitList day={day} />
      </div>

      <div>
        <h3 className="day-detail-section-title">{t.planner.panchangaTitle}</h3>
        <dl className="panchanga-strip">
          <div className="panchanga-cell">
            <dt>{t.planner.tithi}</dt>
            <dd>{isNe ? day.panchanga.tithi_ne : day.panchanga.tithi_en}</dd>
          </div>
          <div className="panchanga-cell">
            <dt>{t.planner.moonNakshatra}</dt>
            <dd>
              {fillTemplate(t.planner.moonNakshatraValue, {
                name: isNe ? day.panchanga.nakshatra_ne : day.panchanga.nakshatra_en,
                pada: num(day.panchanga.pada),
              })}
            </dd>
          </div>
          <div className="panchanga-cell">
            <dt>{t.planner.sunrise}</dt>
            <dd className="tabular">{day.panchanga.sunrise ?? "-"}</dd>
          </div>
          <div className="panchanga-cell">
            <dt>{t.planner.sunset}</dt>
            <dd className="tabular">{day.panchanga.sunset ?? "-"}</dd>
          </div>
        </dl>
      </div>

      <DayNotes notes={day.notes} notesNe={day.notes_ne} />

      {onAsk && (
        <button type="button" className="planner-btn is-primary" onClick={onAsk}>
          <MessageCircle size={16} aria-hidden="true" />
          {t.planner.askDay}
        </button>
      )}
    </div>
  );
};

export const BandGlyph: React.FC<{ band: PlannerBand }> = ({ band }) => {
  if (band === "high") return <span className="band-mark high" aria-hidden="true" />;
  if (band === "steady") return <span className="band-mark steady" aria-hidden="true" />;
  return <span className="band-mark careful" aria-hidden="true" />;
};

export const PlannerError: React.FC<{ message: string; onRetry?: () => void; retryLabel: string }> = ({
  message,
  onRetry,
  retryLabel,
}) => (
  <div className="planner-error" role="alert">
    <span>{message}</span>
    {onRetry && (
      <button type="button" className="planner-btn is-small" onClick={onRetry}>
        {retryLabel}
      </button>
    )}
  </div>
);

/**
 * Layout-shaped skeletons: each one mirrors the block it replaces, so the
 * page keeps its shape while data loads and nothing jumps when it arrives.
 */
export const DaySkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div className="planner-card planner-skeleton-card" role="status" aria-live="polite">
    <span className="planner-visually-hidden">{label}</span>
    <div className="planner-skeleton-row" aria-hidden="true">
      <span className="skeleton planner-skeleton-ring" />
      <div className="planner-skeleton-lines">
        <span className="skeleton planner-skeleton-line is-short" />
        <span className="skeleton planner-skeleton-line" />
        <span className="skeleton planner-skeleton-line is-medium" />
      </div>
    </div>
    <div className="planner-skeleton-lines" aria-hidden="true">
      <span className="skeleton planner-skeleton-line is-medium" />
      <span className="skeleton planner-skeleton-line" />
    </div>
  </div>
);

export const CalendarSkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div className="planner-skeleton-calendar" role="status" aria-live="polite">
    <span className="planner-visually-hidden">{label}</span>
    <div className="planner-skeleton-week" aria-hidden="true">
      {Array.from({ length: 7 }).map((_, i) => (
        <span key={i} className="skeleton planner-skeleton-line is-short" />
      ))}
    </div>
    <div className="planner-skeleton-grid" aria-hidden="true">
      {Array.from({ length: 35 }).map((_, i) => (
        <span key={i} className="skeleton planner-skeleton-cell" />
      ))}
    </div>
  </div>
);

export const ChartSkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div className="planner-skeleton-chart" role="status" aria-live="polite">
    <span className="planner-visually-hidden">{label}</span>
    <div className="planner-skeleton-bars" aria-hidden="true">
      {[44, 58, 36, 70, 52, 64, 48, 76, 60, 42, 68, 54, 72, 46].map((h, i) => (
        <span key={i} className="skeleton planner-skeleton-bar" style={{ height: `${h}%` }} />
      ))}
    </div>
  </div>
);
