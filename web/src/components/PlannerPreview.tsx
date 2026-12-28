"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { BandGlyph, ScoreRing, useBandLabel } from "@/components/PlannerShared";

export type PlannerPreviewKind = "today" | "calendar" | "goals" | "checkin";

interface Props {
  kind: PlannerPreviewKind;
  onCreateChart?: () => void;
}

// Fixed sample figures for the signed-out layout preview. They are illustrative
// only and never come from a chart or from the ephemeris.
const SAMPLE_BARS = [48, 55, 62, 58, 70, 66, 52, 61, 74, 69, 57, 63, 72, 60];
const SAMPLE_DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const SAMPLE_BANDS: Array<"high" | "steady" | "careful"> = [
  "steady", "high", "careful", "steady", "steady", "high", "careful",
  "high", "steady", "steady", "careful", "high", "steady", "high",
  "steady", "careful", "steady", "high", "steady", "steady", "careful",
  "high", "steady", "high", "careful", "steady", "steady", "high",
  "careful", "steady",
];

export const PlannerPreview: React.FC<Props> = ({ kind, onCreateChart }) => {
  const { t } = useLanguage();
  const bandLabel = useBandLabel();
  const p = t.planner.preview;

  const copy: Record<PlannerPreviewKind, { title: string; desc: string }> = {
    today: { title: p.todayTitle, desc: p.todayDesc },
    calendar: { title: p.calendarTitle, desc: p.calendarDesc },
    goals: { title: p.goalsTitle, desc: p.goalsDesc },
    checkin: { title: p.checkinTitle, desc: p.checkinDesc },
  };

  return (
    <section className={`planner-page planner-preview planner-preview-${kind}`} aria-label={`${p.badge}: ${copy[kind].title}`}>
      <header className="planner-head planner-preview-head">
        <div className="planner-head-copy">
          <span className="sample-tag">
            <span className="sample-tag-diamond" aria-hidden="true" />
            {p.badge}
          </span>
          <h1 className="planner-title">{copy[kind].title}</h1>
          <p className="planner-sub">{copy[kind].desc}</p>
        </div>
        {onCreateChart && (
          <div className="planner-preview-action">
            <button type="button" className="btn-primary" onClick={onCreateChart}>
              {p.cta}
            </button>
          </div>
        )}
      </header>

      {kind === "today" && (
        <div className="preview-grid">
          <section className="planner-card preview-card score-card is-sample">
            <ScoreRing score={68} label={p.sampleScoreLabel} />
            <div className="score-meta">
              <span className="planner-eyebrow">{p.sampleScoreLabel}</span>
              <div className="score-band-row">
                <span className="score-band is-steady">
                  <BandGlyph band="steady" />
                  {bandLabel("steady")}
                </span>
              </div>
              <p className="score-focus">{p.sampleFocus}</p>
            </div>
          </section>
          <section className="planner-card preview-card">
            <span className="planner-eyebrow">{t.planner.bestWindows}</span>
            <div className="preview-window">
              <div className="preview-window-head">
                <span className="window-label">{p.sampleWindowBest}</span>
                <span className="sample-tag is-quiet">{p.sampleShort}</span>
              </div>
              <span className="preview-bar" aria-hidden="true" />
            </div>
            <div className="preview-window is-avoid">
              <div className="preview-window-head">
                <span className="window-label">{p.sampleWindowRest}</span>
                <span className="sample-tag is-quiet">{p.sampleShort}</span>
              </div>
              <span className="preview-bar" aria-hidden="true" />
            </div>
          </section>
        </div>
      )}

      {kind === "calendar" && (
        <section className="planner-card preview-card preview-calendar" aria-label={p.sampleMonthLabel}>
          <div className="preview-calendar-head">
            <span className="planner-eyebrow">{p.sampleMonthLabel}</span>
            <span className="sample-tag is-quiet">{p.sampleShort}</span>
          </div>
          <div className="preview-month-grid" aria-hidden="true">
            {t.planner.weekdaysShort.map((wd) => (
              <span key={wd} className="preview-month-weekday">{wd}</span>
            ))}
            {SAMPLE_DAYS.map((day, i) => (
              <span key={day} className={`preview-day band-${SAMPLE_BANDS[i]}`}>
                <span className="preview-day-num">{day}</span>
                <BandGlyph band={SAMPLE_BANDS[i]} />
              </span>
            ))}
          </div>
          <p className="planner-hint">{t.planner.calendar.legendCue}</p>
        </section>
      )}

      {kind === "goals" && (
        <section className="planner-card preview-card preview-goal">
          <div className="preview-goal-head">
            <span className="sample-tag is-quiet">{p.sampleShort}</span>
            <h2 className="planner-card-title">{p.sampleGoalTitle}</h2>
          </div>
          <div className="preview-goal-track" aria-hidden="true">
            <span className="preview-goal-seg" style={{ left: "6%", width: "22%" }} />
            <span className="preview-goal-seg is-next" style={{ left: "38%", width: "28%" }} />
            <span className="preview-goal-seg" style={{ left: "74%", width: "18%" }} />
          </div>
          <div className="preview-goal-period">
            <span className="planner-eyebrow">{p.sampleGoalPeriod}</span>
            <p className="goal-next-dates">{p.sampleGoalStrength}</p>
            <p className="planner-hint">{p.sampleGoalBasis}</p>
          </div>
        </section>
      )}

      {kind === "checkin" && (
        <div className="preview-grid">
          <section className="planner-card preview-card">
            <div className="preview-calendar-head">
              <span className="planner-eyebrow">{p.sampleCheckin}</span>
              <span className="sample-tag is-quiet">{p.sampleShort}</span>
            </div>
            <span className="planner-eyebrow preview-ratings-label">{t.planner.checkin.moodLabel}</span>
            <div className="preview-ratings" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`rating-btn preview-rating${n === 4 ? " is-picked" : ""}`}>
                  <b>{n}</b>
                </span>
              ))}
            </div>
            <span className="planner-eyebrow preview-ratings-label is-second">{t.planner.checkin.energyLabel}</span>
            <div className="preview-ratings" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`rating-btn preview-rating${n === 3 ? " is-picked" : ""}`}>
                  <b>{n}</b>
                </span>
              ))}
            </div>
          </section>
          <section className="planner-card preview-card">
            <span className="planner-eyebrow">{t.planner.checkin.historyTitle}</span>
            <div className="preview-bars" aria-hidden="true">
              {SAMPLE_BARS.map((h, i) => (
                <span key={i} className={`preview-col${i === SAMPLE_BARS.length - 3 ? " is-marked" : ""}`}>
                  <span style={{ height: `${h}%` }} />
                </span>
              ))}
            </div>
            <p className="planner-hint">{p.sampleCheckinHint}</p>
          </section>
        </div>
      )}

      <p className="planner-preview-note">
        <span className="sample-tag-diamond" aria-hidden="true" />
        {p.notYourData}
      </p>
    </section>
  );
};
