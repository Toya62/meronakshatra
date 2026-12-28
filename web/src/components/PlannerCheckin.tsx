"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HardDrive, Save, UserCheck } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import {
  CheckinEntry,
  countCheckinsInWindow,
  fetchPlannerMonth,
  formatShortDate,
  isValidRating,
  lastNDates,
  loadCheckins,
  localTodayIso,
  monthsCovering,
  saveCheckins,
  storageOwner,
  upsertCheckin,
} from "@/lib/planner";
import { ChartSkeleton, fillTemplate, PlannerError } from "@/components/PlannerShared";

interface Props {
  birthData: BirthDataInput;
  hasChart: boolean;
}

const CHART_W = 660;
const CHART_H = 232;
const PAD_L = 34;
const PAD_R = 10;
const PAD_T = 14;
const PAD_B = 32;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;

export const PlannerCheckin: React.FC<Props> = ({ birthData, hasChart }) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const owner = useMemo(() => storageOwner(user?.id), [user?.id]);
  const todayIso = useMemo(() => localTodayIso(), []);
  const birthKey = getBirthKey(hasChart ? birthData : undefined);

  const [entries, setEntries] = useState<CheckinEntry[]>([]);
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [scoreByDate, setScoreByDate] = useState<Record<string, number>>({});
  const [scoresLoading, setScoresLoading] = useState(false);
  const [scoresError, setScoresError] = useState<string | null>(null);
  const [scoresReload, setScoresReload] = useState(0);
  const seqRef = useRef(0);

  const dates = useMemo(() => lastNDates(30, todayIso), [todayIso]);

  const loadEntriesForOwner = useCallback(() => {
    const loaded = loadCheckins(owner);
    setEntries(loaded);
    const todayEntry = loaded.find((e) => e.date === todayIso);
    if (todayEntry) {
      setMood(todayEntry.mood);
      setEnergy(todayEntry.energy);
      setNote(todayEntry.note ?? "");
    } else {
      setMood(0);
      setEnergy(0);
      setNote("");
    }
    setFormError(null);
    setNotice(null);
  }, [owner, todayIso]);

  useEffect(() => {
    loadEntriesForOwner();
  }, [loadEntriesForOwner]);

  useEffect(() => {
    if (!hasChart) return;
    const seq = ++seqRef.current;
    setScoresLoading(true);
    setScoresError(null);
    const months = monthsCovering(dates[0], dates[dates.length - 1]);
    Promise.all(months.map((m) => fetchPlannerMonth(birthData, m.year, m.month)))
      .then((results) => {
        if (seq !== seqRef.current) return;
        const map: Record<string, number> = {};
        for (const r of results) {
          for (const d of r.month.days) map[d.date] = d.score;
        }
        setScoreByDate(map);
      })
      .catch((e: unknown) => {
        if (seq !== seqRef.current) return;
        setScoresError(e instanceof Error ? e.message : t.planner.checkin.chartError);
      })
      .finally(() => {
        if (seq === seqRef.current) setScoresLoading(false);
      });
  }, [birthKey, hasChart, birthData, dates, scoresReload, t.planner.checkin.chartError]);

  const todayEntry = entries.find((e) => e.date === todayIso) ?? null;

  const moodLabels = [
    t.planner.checkin.levels.mood1,
    t.planner.checkin.levels.mood2,
    t.planner.checkin.levels.mood3,
    t.planner.checkin.levels.mood4,
    t.planner.checkin.levels.mood5,
  ];
  const energyLabels = [
    t.planner.checkin.levels.energy1,
    t.planner.checkin.levels.energy2,
    t.planner.checkin.levels.energy3,
    t.planner.checkin.levels.energy4,
    t.planner.checkin.levels.energy5,
  ];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);
    if (!isValidRating(mood) || !isValidRating(energy)) {
      setFormError(t.planner.checkin.chooseRatings);
      return;
    }
    const entry: CheckinEntry = {
      date: todayIso,
      mood,
      energy,
      updatedAt: new Date().toISOString(),
    };
    if (note.trim()) entry.note = note.trim().slice(0, 500);
    const next = upsertCheckin(entries, entry);
    if (!saveCheckins(owner, next)) {
      setFormError(t.planner.checkin.saveError);
      return;
    }
    setEntries(next);
    setFormError(null);
    setNotice(fillTemplate(t.planner.checkin.saved, { date: formatShortDate(todayIso, lang) }));
  };

  const storageLabel =
    owner.scope === "account" ? t.planner.checkin.storageAccount : t.planner.checkin.storageDevice;
  const StorageIcon = owner.scope === "account" ? UserCheck : HardDrive;

  const byDate = useMemo(() => {
    const map: Record<string, CheckinEntry> = {};
    for (const e of entries) map[e.date] = e;
    return map;
  }, [entries]);

  const recent = useMemo(() => entries.slice(0, 6), [entries]);
  const loggedInWindow = countCheckinsInWindow(entries, dates);

  const slot = PLOT_W / dates.length;
  const barW = Math.max(6, slot - 6);
  const yFor = (value: number, max: number) => PAD_T + PLOT_H * (1 - Math.max(0, Math.min(max, value)) / max);

  const renderChart = () => {
    if (scoresLoading) return <ChartSkeleton label={t.planner.checkin.chartLoading} />;
    if (scoresError) {
      return (
        <PlannerError
          message={`${t.planner.checkin.chartError} ${scoresError}`}
          onRetry={() => setScoresReload((n) => n + 1)}
          retryLabel={t.planner.checkin.retry}
        />
      );
    }
    return (
      <>
        <svg
          className="checkin-chart"
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label={t.planner.checkin.chartAria}
        >
          <title>{t.planner.checkin.chartAria}</title>
          {[0, 25, 50, 75, 100].map((v) => {
            const y = yFor(v, 100);
            return (
              <g key={v}>
                <line className="chart-grid-line" x1={PAD_L} x2={CHART_W - PAD_R} y1={y} y2={y} />
                <text className="chart-axis-label" x={PAD_L - 6} y={y + 3.5} textAnchor="end">
                  {v}
                </text>
              </g>
            );
          })}
          {dates.map((date, i) => {
            const x = PAD_L + i * slot + (slot - barW) / 2;
            const score = scoreByDate[date];
            const entry = byDate[date];
            const labelDay = parseInt(date.slice(8, 10), 10);
            const showX = i === 0 || i === dates.length - 1 || i % 5 === 0;
            return (
              <g key={date}>
                {typeof score === "number" && (
                  <rect
                    className={`chart-bar${date === todayIso ? " is-today" : ""}`}
                    x={x}
                    y={yFor(score, 100)}
                    width={barW}
                    height={Math.max(1, PAD_T + PLOT_H - yFor(score, 100))}
                    rx={2}
                  >
                    <title>{`${date}: ${score}`}</title>
                  </rect>
                )}
                {entry && (
                  <>
                    <circle
                      className="chart-mood"
                      cx={x + barW / 2}
                      cy={yFor(entry.mood, 5)}
                      r={4.2}
                    >
                      <title>{`${date} ${t.planner.checkin.moodLabel} ${entry.mood}/5`}</title>
                    </circle>
                    <rect
                      className="chart-energy"
                      x={x + barW / 2 - 4}
                      y={yFor(entry.energy, 5) - 4}
                      width={8}
                      height={8}
                      rx={1}
                    >
                      <title>{`${date} ${t.planner.checkin.energyLabel} ${entry.energy}/5`}</title>
                    </rect>
                  </>
                )}
                {showX && (
                  <text
                    className="chart-axis-label"
                    x={PAD_L + i * slot + slot / 2}
                    y={CHART_H - 10}
                    textAnchor="middle"
                  >
                    {labelDay}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="chart-legend">
          <span className="chart-legend-item">
            <span className="legend-bar" aria-hidden="true" />
            {t.planner.checkin.scoreLegend}
          </span>
          <span className="chart-legend-item">
            <span className="legend-dot" aria-hidden="true" />
            {t.planner.checkin.moodLegend}
          </span>
          <span className="chart-legend-item">
            <span className="legend-ring" aria-hidden="true" />
            {t.planner.checkin.energyLegend}
          </span>
        </div>
      </>
    );
  };

  const renderRatingGroup = (
    id: string,
    label: string,
    value: number,
    setValue: (v: number) => void,
    labels: string[],
  ) => (
    <fieldset className="rating-group">
      <legend>{label}</legend>
      <div className="rating-options" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            id={`${id}-${v}`}
            role="radio"
            aria-checked={value === v}
            aria-label={fillTemplate(t.planner.checkin.ratingAria, { label, value: v })}
            className="rating-btn"
            onClick={() => setValue(v)}
          >
            <b>{v}</b>
            <span>{labels[v - 1]}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="planner-page">
      <div className="planner-head">
        <div className="planner-head-copy">
          <p className="planner-kicker">{t.planner.eyebrow}</p>
          <h1 className="planner-title">{t.planner.checkin.title}</h1>
          <p className="planner-sub">{t.planner.checkin.subtitle}</p>
        </div>
      </div>

      <div className="checkin-layout">
        <section className="planner-card" aria-label={t.planner.checkin.title}>
          <div className="planner-card-head">
            <h2 className="planner-card-title">{formatShortDate(todayIso, lang)}</h2>
            <p className="storage-label">
              <StorageIcon size={15} aria-hidden="true" />
              {storageLabel}
            </p>
          </div>

          <form className="checkin-form" onSubmit={submit} noValidate>
            {todayEntry && (
              <p className="planner-hint" role="status">
                {t.planner.checkin.existingToday}
              </p>
            )}
            {renderRatingGroup("checkin-mood", t.planner.checkin.moodLabel, mood, setMood, moodLabels)}
            {renderRatingGroup(
              "checkin-energy",
              t.planner.checkin.energyLabel,
              energy,
              setEnergy,
              energyLabels,
            )}
            <div className="goal-field">
              <label className="goal-label" htmlFor="checkin-note">
                {t.planner.checkin.noteLabel}
              </label>
              <textarea
                id="checkin-note"
                className="checkin-textarea"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.planner.checkin.notePlaceholder}
                maxLength={500}
              />
            </div>
            {formError && (
              <p className="goal-form-error" role="alert">
                {formError}
              </p>
            )}
            {notice && (
              <p className="planner-status" role="status">
                {notice}
              </p>
            )}
            <div className="checkin-actions">
              <button type="submit" className="planner-btn is-primary">
                <Save size={16} aria-hidden="true" />
                {todayEntry ? t.planner.checkin.update : t.planner.checkin.save}
              </button>
            </div>
            <p className="checkin-disclaimer">{t.planner.checkin.disclaimer}</p>
          </form>
        </section>

        <section className="planner-card history-card" aria-label={t.planner.checkin.historyTitle}>
          <div className="planner-card-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="planner-card-title">{t.planner.checkin.historyTitle}</h2>
              <p className="planner-hint" style={{ marginTop: 4 }}>
                {t.planner.checkin.historyHint}
              </p>
            </div>
            <span className="planner-chip">
              {fillTemplate(t.planner.checkin.checkinsLogged, { n: loggedInWindow })}
            </span>
          </div>

          {!hasChart ? (
            <p className="planner-hint">{t.planner.checkin.chartError}</p>
          ) : (
            renderChart()
          )}

          {loggedInWindow === 0 && !scoresLoading && !scoresError && hasChart && (
            <p className="planner-hint">{t.planner.checkin.noHistory}</p>
          )}

          <div>
            <h3 className="planner-card-title" style={{ fontSize: "1.02rem", marginBottom: 8 }}>
              {t.planner.checkin.recentTitle}
            </h3>
            {recent.length === 0 ? (
              <p className="planner-hint">{t.planner.checkin.recentEmpty}</p>
            ) : (
              <ul className="checkin-recent">
                {recent.map((e) => (
                  <li key={e.date}>
                    <span className="checkin-recent-date">{formatShortDate(e.date, lang)}</span>
                    <span className="checkin-recent-scores">
                      <span>
                        {t.planner.checkin.moodLabel} {e.mood}/5
                      </span>
                      <span>
                        {t.planner.checkin.energyLabel} {e.energy}/5
                      </span>
                    </span>
                    {e.note && <p className="checkin-recent-note">{e.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
