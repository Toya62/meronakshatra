"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  HardDrive,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import {
  buildGoalAiContext,
  createGoal,
  deleteGoal,
  fetchGoalPeriods,
  formatShortDate,
  GoalCategory,
  GOAL_CATEGORY_LIST,
  GoalPeriod,
  GoalPeriods,
  loadGoals,
  localTodayIso,
  PlannerGoal,
  saveGoals,
  storageOwner,
  updateGoal,
} from "@/lib/planner";
import { DaySkeleton, fillTemplate, PlannerError } from "@/components/PlannerShared";

interface Props {
  birthData: BirthDataInput;
  hasChart: boolean;
  onAsk: (question: string, context: string) => void;
}

function isoDayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export const PlannerGoals: React.FC<Props> = ({ birthData, hasChart, onAsk }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const { user } = useAuth();
  const owner = useMemo(() => storageOwner(user?.id), [user?.id]);
  const todayIso = useMemo(() => localTodayIso(), []);
  const birthKey = getBirthKey(hasChart ? birthData : undefined);

  const [goals, setGoals] = useState<PlannerGoal[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GoalCategory>("career");
  const [targetDate, setTargetDate] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [periods, setPeriods] = useState<GoalPeriods | null>(null);
  const [periodsLoading, setPeriodsLoading] = useState(false);
  const [periodsError, setPeriodsError] = useState<string | null>(null);
  const [periodsReload, setPeriodsReload] = useState(0);
  const periodsSeq = useRef(0);

  // Load the bucket for the active owner (account id or device).
  useEffect(() => {
    setGoals(loadGoals(owner));
    setSelectedId(null);
    setFormOpen(false);
    setEditingId(null);
    setDeleteTargetId(null);
    setNotice(null);
    setFormError(null);
  }, [owner]);

  const selectedGoal = useMemo(
    () => goals.find((g) => g.id === selectedId) ?? null,
    [goals, selectedId],
  );

  const selectedCategory = selectedGoal?.category ?? null;

  useEffect(() => {
    if (!selectedGoal || !hasChart || !selectedCategory) {
      periodsSeq.current += 1;
      setPeriods(null);
      setPeriodsLoading(false);
      setPeriodsError(null);
      return;
    }
    const seq = ++periodsSeq.current;
    setPeriods(null);
    setPeriodsLoading(true);
    setPeriodsError(null);
    fetchGoalPeriods(birthData, selectedCategory, null, 90)
      .then(({ periods: data }) => {
        if (seq !== periodsSeq.current) return;
        setPeriods(data);
      })
      .catch((e: unknown) => {
        if (seq !== periodsSeq.current) return;
        setPeriodsError(e instanceof Error ? e.message : t.planner.goals.periodsError);
      })
      .finally(() => {
        if (seq === periodsSeq.current) setPeriodsLoading(false);
      });
    // selectedGoal.id is read through selectedCategory; include both to refetch
    // when another goal of the same category is opened.
  }, [selectedId, selectedCategory, birthKey, hasChart, periodsReload, selectedGoal, birthData, t.planner.goals.periodsError]);

  const persist = useCallback(
    (next: PlannerGoal[]): boolean => {
      const ok = saveGoals(owner, next);
      if (!ok) {
        setFormError(t.planner.goals.saveError);
        return false;
      }
      setGoals(next);
      return true;
    },
    [owner, t.planner.goals.saveError],
  );

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setCategory("career");
    setTargetDate("");
    setNote("");
    setFormError(null);
    setNotice(null);
    setDeleteTargetId(null);
    setFormOpen(true);
  };

  const openEdit = (goal: PlannerGoal) => {
    setEditingId(goal.id);
    setTitle(goal.title);
    setCategory(goal.category);
    setTargetDate(goal.targetDate ?? "");
    setNote(goal.note ?? "");
    setFormError(null);
    setNotice(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const submitForm = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(t.planner.goals.titleRequired);
      return;
    }
    const input = {
      title: cleanTitle,
      category,
      targetDate: targetDate || undefined,
      note: note.trim() || undefined,
    };
    if (editingId) {
      const next = updateGoal(goals, editingId, input);
      if (persist(next)) {
        setFormOpen(false);
        setEditingId(null);
        setNotice(t.planner.goals.goalSaved);
      }
      return;
    }
    const created = createGoal(input);
    const next = [created, ...goals];
    if (persist(next)) {
      setFormOpen(false);
      setSelectedId(created.id);
      setNotice(t.planner.goals.goalSaved);
    }
  };

  const confirmDelete = (id: string) => {
    const next = deleteGoal(goals, id);
    if (persist(next)) {
      setDeleteTargetId(null);
      if (selectedId === id) setSelectedId(null);
      setNotice(null);
    }
  };

  const storageLabel = owner.scope === "account" ? t.planner.goals.storageAccount : t.planner.goals.storageDevice;
  const StorageIcon = owner.scope === "account" ? UserCheck : HardDrive;

  const askGoal = (goal: PlannerGoal, data: GoalPeriods | null) => {
    const question = fillTemplate(t.planner.askGoalQuestion, { title: goal.title });
    onAsk(question, buildGoalAiContext(goal, data, lang));
  };

  const renderForm = () => (
    <form className="goal-form" onSubmit={submitForm} noValidate>
      <div className="goal-field is-wide">
        <label className="goal-label" htmlFor="goal-title-input">
          {t.planner.goals.titleLabel}
        </label>
        <input
          id="goal-title-input"
          className="goal-input"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.planner.goals.titlePlaceholder}
          maxLength={120}
          required
          autoFocus
        />
      </div>
      <div className="goal-field">
        <label className="goal-label" htmlFor="goal-category-input">
          {t.planner.goals.categoryLabel}
        </label>
        <select
          id="goal-category-input"
          className="goal-select"
          value={category}
          onChange={(e) => setCategory(e.target.value as GoalCategory)}
        >
          {GOAL_CATEGORY_LIST.map((c) => (
            <option key={c} value={c}>
              {t.planner.goals.categories[c]}
            </option>
          ))}
        </select>
      </div>
      <div className="goal-field">
        <label className="goal-label" htmlFor="goal-date-input">
          {t.planner.goals.targetDateLabel}
        </label>
        <input
          id="goal-date-input"
          className="goal-input"
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
      </div>
      <div className="goal-field is-wide">
        <label className="goal-label" htmlFor="goal-note-input">
          {t.planner.goals.noteLabel}
        </label>
        <textarea
          id="goal-note-input"
          className="goal-textarea"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t.planner.goals.notePlaceholder}
          maxLength={500}
        />
      </div>
      {formError && (
        <p className="goal-form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="goal-form-actions">
        <button type="submit" className="planner-btn is-primary">
          {t.planner.goals.save}
        </button>
        <button type="button" className="planner-btn" onClick={closeForm}>
          {t.planner.goals.cancel}
        </button>
      </div>
    </form>
  );

  const renderPeriodSection = (goal: PlannerGoal) => {
    if (!hasChart) {
      return <p className="planner-hint">{t.common.house}: -</p>;
    }
    if (periodsLoading) return <DaySkeleton label={t.planner.goals.periodsLoading} />;
    if (periodsError) {
      return (
        <PlannerError
          message={`${t.planner.goals.periodsError} ${periodsError}`}
          onRetry={() => setPeriodsReload((n) => n + 1)}
          retryLabel={t.planner.goals.retry}
        />
      );
    }
    if (!periods) return null;

    const totalDays = Math.max(1, periods.days);
    const startNum = isoDayNumber(periods.start_date);
    const todayOffsetPct = Math.max(
      0,
      Math.min(100, ((isoDayNumber(todayIso) - startNum) / totalDays) * 100),
    );
    const nextPeriod: GoalPeriod | null =
      periods.periods.find((p) => p.end >= todayIso) ?? null;

    return (
      <>
        <p className="goal-mapping">
          <strong>{t.planner.goals.mappingTitle}: </strong>
          {fillTemplate(t.planner.goals.mappingHouses, {
            houses: periods.houses.map((h) => String(h)).join(", "),
            lords: (isNe ? periods.house_lords_ne : periods.house_lords).join(", "),
          })}
        </p>

        <div>
          <p className="planner-hint" style={{ marginBottom: 6 }}>
            {t.planner.goals.windowHint}
          </p>
          <div
            className="goal-timeline"
            role="img"
            aria-label={fillTemplate(t.planner.goals.timelineLabel, {
              start: formatShortDate(periods.start_date, lang),
              end: formatShortDate(periods.end_date, lang),
            })}
          >
            <div className="goal-timeline-track">
              {periods.periods.map((p, i) => {
                const left = Math.max(0, Math.min(100, ((isoDayNumber(p.start) - startNum) / totalDays) * 100));
                const width = Math.max(1.4, Math.min(100 - left, (p.days / totalDays) * 100));
                return (
                  <span
                    key={`${p.start}-${i}`}
                    className={`goal-timeline-seg${p === nextPeriod ? " is-next" : ""}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                );
              })}
              <span className="goal-timeline-today" style={{ left: `${todayOffsetPct}%` }}>
                <span>{t.planner.dateToday}</span>
              </span>
            </div>
            <div className="goal-timeline-ends">
              <span>{formatShortDate(periods.start_date, lang)}</span>
              <span>{formatShortDate(periods.end_date, lang)}</span>
            </div>
          </div>
        </div>

        {periods.periods.length === 0 ? (
          <div className="planner-card" style={{ borderStyle: "dashed", padding: 18 }}>
            <p style={{ margin: "0 0 6px", color: "var(--text-high)", fontWeight: 600 }}>
              {t.planner.goals.noPeriods}
            </p>
            <p className="planner-hint">{t.planner.goals.noPeriodsNote}</p>
          </div>
        ) : (
          <>
            {nextPeriod && (
              <div className="goal-next">
                <span className="goal-next-kind">{t.planner.goals.nextWindow}</span>
                <p className="goal-next-dates">
                  {formatShortDate(nextPeriod.start, lang)} - {formatShortDate(nextPeriod.end, lang)} ·{" "}
                  {fillTemplate(t.planner.goals.periodDays, { n: nextPeriod.days })}
                </p>
                <p className="goal-next-label">{isNe ? nextPeriod.label_ne : nextPeriod.label_en}</p>
              </div>
            )}
            <ul className="goal-period-list">
              {periods.periods.map((p, i) => (
                <li key={`${p.start}-${i}`} className="goal-period">
                  <div className="goal-period-head">
                    <span className="goal-period-dates">
                      {formatShortDate(p.start, lang)} - {formatShortDate(p.end, lang)}
                    </span>
                    <span className="goal-period-strength">
                      {fillTemplate(t.planner.goals.periodStrength, { score: p.strength })} ·{" "}
                      {fillTemplate(t.planner.goals.periodDays, { n: p.days })}
                    </span>
                  </div>
                  <p className="goal-period-label">{isNe ? p.label_ne : p.label_en}</p>
                  <span className="planner-eyebrow" style={{ marginBottom: 4 }}>
                    {t.planner.goals.basisTitle}
                  </span>
                  <ul className="goal-reasons">
                    {p.reasons.map((r) => (
                      <li key={r.key}>{isNe ? r.text_ne : r.text_en}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </>
        )}

        <div>
          <button
            type="button"
            className="planner-btn is-primary"
            onClick={() => askGoal(goal, periods)}
          >
            <MessageCircle size={16} aria-hidden="true" />
            {t.planner.askGoal}
          </button>
        </div>
      </>
    );
  };

  const renderDetail = (goal: PlannerGoal) => (
    <section className="planner-card goal-detail" aria-label={t.planner.goals.goalDetail}>
      <div className="goal-detail-head">
        <button
          type="button"
          className="planner-btn is-small"
          onClick={() => {
            setSelectedId(null);
            setDeleteTargetId(null);
            setNotice(null);
          }}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {t.planner.goals.backToList}
        </button>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button type="button" className="planner-btn is-small" onClick={() => openEdit(goal)}>
            <Pencil size={14} aria-hidden="true" />
            {t.planner.goals.edit}
          </button>
          <button
            type="button"
            className="planner-btn is-small is-danger"
            onClick={() => setDeleteTargetId(goal.id)}
          >
            <Trash2 size={14} aria-hidden="true" />
            {t.planner.goals.delete}
          </button>
        </div>
      </div>

      {deleteTargetId === goal.id && (
        <div className="goal-delete-confirm" role="alertdialog" aria-label={t.planner.goals.deleteConfirm}>
          <span style={{ flex: "1 1 200px" }}>{t.planner.goals.deleteConfirm}</span>
          <button type="button" className="planner-btn is-small is-danger" onClick={() => confirmDelete(goal.id)}>
            {t.planner.goals.deleteConfirmYes}
          </button>
          <button type="button" className="planner-btn is-small" onClick={() => setDeleteTargetId(null)}>
            {t.planner.goals.deleteConfirmNo}
          </button>
        </div>
      )}

      <div>
        <span className="goal-cat">{t.planner.goals.categories[goal.category]}</span>
        <h2 className="goal-detail-title">{goal.title}</h2>
        {goal.targetDate && (
          <p className="goal-meta" style={{ marginTop: 6 }}>
            <CalendarClock size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 4 }} />
            {t.planner.goals.targetLabel}: {formatShortDate(goal.targetDate, lang)}
          </p>
        )}
        {goal.note && <p className="goal-note" style={{ marginTop: 8 }}>{goal.note}</p>}
      </div>

      <div>
        <h3 className="planner-card-title" style={{ marginBottom: 4 }}>
          {t.planner.goals.windowTitle}
        </h3>
        {renderPeriodSection(goal)}
      </div>
    </section>
  );

  return (
    <div className="planner-page">
      <div className="planner-head">
        <div className="planner-head-copy">
          <p className="planner-kicker">{t.planner.eyebrow}</p>
          <h1 className="planner-title">{t.planner.goals.title}</h1>
          <p className="planner-sub">{t.planner.goals.subtitle}</p>
        </div>
      </div>

      <div className="goals-toolbar">
        <p className="storage-label">
          <StorageIcon size={15} aria-hidden="true" />
          {storageLabel}
        </p>
        {!formOpen && goals.length > 0 && (
          <button type="button" className="planner-btn is-primary" onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            {t.planner.goals.add}
          </button>
        )}
      </div>

      {notice && (
        <p className="planner-status" role="status">
          {notice}
        </p>
      )}

      {formOpen && (
        <section aria-label={editingId ? t.planner.goals.editTitle : t.planner.goals.createTitle}>
          <h2 className="planner-card-title" style={{ marginBottom: 12 }}>
            {editingId ? t.planner.goals.editTitle : t.planner.goals.createTitle}
          </h2>
          {renderForm()}
        </section>
      )}

      {!formOpen && selectedGoal && renderDetail(selectedGoal)}

      {!formOpen && !selectedGoal && (
        <>
          {goals.length === 0 ? (
            <section className="planner-card" style={{ textAlign: "center", padding: "40px 20px" }}>
              <span className="goal-cat" style={{ marginBottom: 10 }}>
                <ShieldCheck size={14} aria-hidden="true" style={{ marginRight: 6 }} />
                {t.planner.goals.title}
              </span>
              <h2 className="planner-card-title" style={{ fontSize: "1.4rem", margin: "8px 0" }}>
                {t.planner.goals.empty}
              </h2>
              <p className="planner-hint" style={{ maxWidth: "46ch", margin: "0 auto 14px" }}>
                {t.planner.goals.emptyDesc}
              </p>
              <button type="button" className="planner-btn is-primary" onClick={openCreate}>
                <Plus size={16} aria-hidden="true" />
                {t.planner.goals.emptyCta}
              </button>
            </section>
          ) : (
            <div className="goals-grid">
              {goals.map((goal) => (
                <article key={goal.id} className="goal-card">
                  <div className="goal-card-top">
                    <span className="goal-cat">{t.planner.goals.categories[goal.category]}</span>
                  </div>
                  <button
                    type="button"
                    className="goal-title-btn"
                    onClick={() => {
                      setDeleteTargetId(null);
                      setNotice(null);
                      setSelectedId(goal.id);
                    }}
                  >
                    {goal.title}
                  </button>
                  {goal.targetDate && (
                    <p className="goal-meta">
                      {t.planner.goals.targetLabel}: {formatShortDate(goal.targetDate, lang)}
                    </p>
                  )}
                  {goal.note && <p className="goal-note">{goal.note}</p>}
                  {deleteTargetId === goal.id ? (
                    <div className="goal-delete-confirm">
                      <span style={{ flex: "1 1 100%" }}>{t.planner.goals.deleteConfirm}</span>
                      <button
                        type="button"
                        className="planner-btn is-small is-danger"
                        onClick={() => confirmDelete(goal.id)}
                        aria-label={fillTemplate(t.planner.goals.deleteAria, { title: goal.title })}
                      >
                        {t.planner.goals.deleteConfirmYes}
                      </button>
                      <button
                        type="button"
                        className="planner-btn is-small"
                        onClick={() => setDeleteTargetId(null)}
                      >
                        {t.planner.goals.deleteConfirmNo}
                      </button>
                    </div>
                  ) : (
                    <div className="goal-card-actions">
                      <button
                        type="button"
                        className="planner-btn is-small"
                        onClick={() => {
                          setDeleteTargetId(null);
                          setNotice(null);
                          setSelectedId(goal.id);
                        }}
                      >
                        {t.planner.goals.openDetail}
                      </button>
                      <button
                        type="button"
                        className="planner-btn is-small"
                        onClick={() => openEdit(goal)}
                        aria-label={fillTemplate(t.planner.goals.editAria, { title: goal.title })}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        {t.planner.goals.edit}
                      </button>
                      <button
                        type="button"
                        className="planner-btn is-small is-danger"
                        onClick={() => setDeleteTargetId(goal.id)}
                        aria-label={fillTemplate(t.planner.goals.deleteAria, { title: goal.title })}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        {t.planner.goals.delete}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
