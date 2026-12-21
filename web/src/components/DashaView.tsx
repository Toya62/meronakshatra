"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { VimshottariData, BirthDataInput, ChartData } from "@/lib/types";
import {
  ExtendedDashasReport,
  ExtendedDashaPeriod,
  ExtendedDashaSystem,
  fetchExtendedDashas,
} from "@/lib/api";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { EmptyState } from "@/components/EmptyState";
import { Clock, ChevronDown, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { en } from "@/lib/i18n/dictionaries/en";
import {
  buildSookshmaPeriods,
  buildVimshottariRows,
  canonicalPlanetName,
  currentDashaPath,
  toggleExpandedKey,
  type DashaTreeRow,
} from "@/lib/dashaTree";

interface Props {
  dashas?: VimshottariData;
  birth?: BirthDataInput;
  chart?: ChartData | null;
  onNavigateToChart?: () => void;
  system?: SystemId;
  onSystemChange?: (system: SystemId) => void;
  isLoading?: boolean;
}

type SystemId = "vimshottari" | "yogini" | "tribhagi";

const DAY_MS = 86400000;

function parseDate(value: string): number {
  return new Date(value.replace("Z", "")).getTime();
}

function progressOf(start: string, end: string): number {
  const s = parseDate(start);
  const e = parseDate(end);
  const now = Date.now();
  if (now <= s) return 0;
  if (now >= e) return 100;
  return Math.min(100, Math.max(0, ((now - s) / (e - s)) * 100));
}

interface LifeTimelineRow {
  key: string;
  title: string;
  start: string;
  end: string;
  isCurrent: boolean;
}

function LifeTimelineStrip({
  rows,
  labels,
  onSelect,
  parseDate,
  num,
}: {
  rows: LifeTimelineRow[];
  labels: { title: string; hint: string; today: string; now: string; level: string };
  onSelect: (key: string) => void;
  parseDate: (s: string) => number;
  num: (value: string | number) => string;
}) {
  if (rows.length === 0) return null;
  const nowMs = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="card timing-card">
      <div className="life-timeline-head">
        <h4 className="timing-section-title">{labels.title}</h4>
        <span className="today-marker" aria-label={`${labels.today}: ${num(today)}`}>
          {labels.today} · {num(today)}
        </span>
        <span className="timing-muted">{labels.hint}</span>
      </div>
      <div className="life-timeline-track" role="group" aria-label={labels.title}>
        {rows.map((row) => {
          const sMs = parseDate(row.start);
          const eMs = parseDate(row.end);
          const pct = row.isCurrent && eMs > sMs
            ? Math.min(100, Math.max(0, ((nowMs - sMs) / (eMs - sMs)) * 100))
            : 0;
          const shortTitle = row.title.replace(" Mahadasha", "").replace(" महादशा", "");
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => onSelect(row.key)}
              aria-current={row.isCurrent ? "step" : undefined}
              aria-label={`${shortTitle} ${labels.level}, ${row.start.slice(0, 10)} – ${row.end.slice(0, 10)}${row.isCurrent ? `, ${labels.today}` : ""}`}
              className={`life-timeline-card transition-smooth${row.isCurrent ? " is-current" : ""}`}
            >
              <span className="life-timeline-card-top">
                <span className="life-timeline-name">{shortTitle}</span>
                {row.isCurrent && <span className="badge badge-gold">{labels.now}</span>}
              </span>
              <span className="dasha-level">{labels.level}</span>
              <span className="life-timeline-years timing-mono">
                {num(row.start.slice(0, 4))}–{num(row.end.slice(0, 4))}
              </span>
              {row.isCurrent && (
                <span className="life-timeline-progress" aria-hidden="true">
                  <div style={{ width: `${pct.toFixed(1)}%` }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const DashaView: React.FC<Props> = ({ dashas, birth, onNavigateToChart, system: controlledSystem, onSystemChange, isLoading }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const nakLabel = (name: string) => {
    if (!isNe) return name;
    const idx = en.nakshatras.names.indexOf(name);
    return (idx >= 0 ? t.nakshatras.names[idx] : undefined) || name;
  };
  const [internalSystem, setInternalSystem] = useState<SystemId>("vimshottari");
  const system = controlledSystem ?? internalSystem;
  const setSystem = (next: SystemId) => { setInternalSystem(next); onSystemChange?.(next); };
  // Every level opens independently: opening one row never collapses
  // another, so the reader can compare periods side by side.
  const [expandedMds, setExpandedMds] = useState<Set<string>>(() => new Set());
  const [expandedSubs, setExpandedSubs] = useState<Set<string>>(() => new Set());
  const [expandedPds, setExpandedPds] = useState<Set<string>>(() => new Set());
  const [extendedData, setExtendedData] = useState<ExtendedDashasReport | null>(null);
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const [extRetryTick, setExtRetryTick] = useState(0);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Both legacy Tribhagi modes compute the same classical 40-year cycle, so
  // the view uses one Tribhagi dataset.
  const extSystemForKeys: ExtendedDashaSystem | null = extendedData
    ? system === "yogini"
      ? extendedData.yogini
      : extendedData.tribhagi_balanced
    : null;

  // Open the running period's path (Mahadasha -> Antardasha -> Pratyantardasha)
  // as soon as a chart or system loads, so the current period is never hidden.
  const currentTreeKeys = useMemo(() => {
    if (system === "vimshottari") {
      return currentDashaPath(dashas);
    }
    if (!extSystemForKeys) return null;
    const ext = extSystemForKeys;
    const mdIdx = ext.mahadashas.findIndex(
      (md) => ext.current_md && md.lord === ext.current_md.lord && md.start === ext.current_md.start
    );
    if (mdIdx < 0) return null;
    const md = ext.mahadashas[mdIdx];
    const mdKey = `ext-${mdIdx}-${md.start}`;
    const adIdx = (md.subs ?? []).findIndex(
      (ad) => ext.current_ad && ad.lord === ext.current_ad.lord && ad.start === ext.current_ad.start
    );
    if (adIdx < 0) return { mdKey, adKey: null, pdKey: null };
    const ad = md.subs![adIdx];
    const adKey = `${mdKey}-ad-${adIdx}`;
    const pdIdx = (ad.subs ?? []).findIndex(
      (pd) => ext.current_pd && pd.lord === ext.current_pd.lord && pd.start === ext.current_pd.start
    );
    const pdKey = pdIdx >= 0 ? `${adKey}-pd-${pdIdx}` : null;
    return { mdKey, adKey, pdKey };
  }, [dashas, system, extSystemForKeys]);

  useEffect(() => {
    if (!currentTreeKeys?.mdKey) return;
    const { mdKey, adKey, pdKey } = currentTreeKeys;
    setExpandedMds((prev) => new Set(prev).add(mdKey));
    if (adKey) setExpandedSubs((prev) => new Set(prev).add(adKey));
    if (pdKey) setExpandedPds((prev) => new Set(prev).add(pdKey));
  }, [currentTreeKeys]);

  const toggleExpanded = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    key: string
  ) => {
    setter((prev) => toggleExpandedKey(prev, key));
  };

  useEffect(() => {
    if (!birth || system === "vimshottari" || extendedData) return;
    let active = true;
    setExtLoading(true);
    setExtError(null);
    fetchExtendedDashas(birth)
      .then((res) => {
        if (active) setExtendedData(res);
      })
      .catch((err: unknown) => {
        if (active) setExtError((err as Error).message);
      })
      .finally(() => {
        if (active) setExtLoading(false);
      });
    return () => {
      active = false;
    };
  }, [birth, system, extendedData, extRetryTick]);

  useEffect(() => {
    setExtendedData(null);
    setExtError(null);
  }, [birth]);

  const planetName = (lord: string): string => {
    const key = canonicalPlanetName(lord);
    return isNe ? t.planets.names[key as keyof typeof t.planets.names] || key : key;
  };

  const birthTime = useMemo(() => {
    if (!birth) return null;
    return new Date(birth.year, birth.month - 1, birth.day, birth.hour, birth.minute).getTime();
  }, [birth]);

  const ageAt = (start: string): string | null => {
    if (birthTime === null) return null;
    const years = (parseDate(start) - birthTime) / (365.25 * DAY_MS);
    if (years < 0) return null;
    const whole = Math.floor(years);
    return t.dasha.ageYears.replace("{years}", num(whole));
  };

  const remaining = (end: string): string => {
    const days = Math.round((parseDate(end) - Date.now()) / DAY_MS);
    if (days <= 0) return t.dasha.ended;
    if (days < 60) return isNe ? `${num(days)} दिन बाँकी` : `${days} days left`;
    const months = Math.round(days / 30.44);
    if (months < 24) return isNe ? `${num(months)} महिना बाँकी` : `${months} months left`;
    const years = (days / 365.25).toFixed(1);
    return isNe ? `${num(years)} वर्ष बाँकी` : `${years} years left`;
  };

  if (isLoading && !dashas) {
    return <div className="skeleton dasha-skeleton" role="status" aria-label={t.dasha.loading} />;
  }
  if (!dashas || dashas.mahadashas.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title={t.dasha.emptyTitle}
        description={t.dasha.emptyDesc}
        actionLabel={onNavigateToChart ? t.dasha.goToChart : undefined}
        onAction={onNavigateToChart}
      />
    );
  }

  const extSystem = extSystemForKeys;
  const extCurrentPd = extSystem?.current_pd ?? null;

  const vimRows: DashaTreeRow[] = buildVimshottariRows(dashas, (lord, level) =>
    level === 0
      ? isNe
        ? `${planetName(lord)} महादशा`
        : `${planetName(lord)} Mahadasha`
      : planetName(lord)
  );

  const extRows: DashaTreeRow[] = (extSystem?.mahadashas ?? []).map(
    (md: ExtendedDashaPeriod, idx: number) => {
      const isCurrent =
        extSystem?.current_md?.lord === md.lord && extSystem?.current_md?.start === md.start;
      const title = md.yogini ? `${md.yogini} (${planetName(md.lord)})` : planetName(md.lord);
      const mdKey = `ext-${idx}-${md.start}`;
      return {
        key: mdKey,
        title,
        start: md.start,
        end: md.end,
        durationYears: md.duration_years,
        isCurrent,
        subs: md.subs?.map((ad, adIdx) => {
          const adKey = `${mdKey}-ad-${adIdx}`;
          return {
            key: adKey,
            title: ad.yogini ? `${ad.yogini} (${planetName(ad.lord)})` : planetName(ad.lord),
            start: ad.start,
            end: ad.end,
            isCurrent:
              extSystem?.current_ad?.lord === ad.lord && extSystem?.current_ad?.start === ad.start,
            subs: ad.subs?.map((pd, pdIdx) => {
              const pdKey = `${adKey}-pd-${pdIdx}`;
              const sds = pd.subs?.length
                ? pd.subs
                : buildSookshmaPeriods(
                    pd,
                    system === "yogini" ? "yogini" : "vimshottari",
                  );
              return {
                key: pdKey,
                title: pd.yogini ? `${pd.yogini} (${planetName(pd.lord)})` : planetName(pd.lord),
                start: pd.start,
                end: pd.end,
                isCurrent:
                  extCurrentPd?.lord === pd.lord && extCurrentPd?.start === pd.start,
                subs: sds.map((sd, sdIdx) => ({
                  key: `${pdKey}-sd-${sdIdx}`,
                  title: sd.yogini
                    ? `${sd.yogini} (${planetName(sd.lord)})`
                    : planetName(sd.lord),
                  start: sd.start,
                  end: sd.end,
                  isCurrent: false,
                })),
              };
            }),
          };
        }),
      };
    }
  );

  const rows = system === "vimshottari" ? vimRows : extRows;

  const jumpToRow = (key: string) => {
    setExpandedMds((prev) => new Set(prev).add(key));
    rowRefs.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  type CurrentCard = { label: string; lord: string; start: string; end: string; color: string };
  const currentCards: CurrentCard[] =
    system === "vimshottari"
      ? ([
          dashas.current_md && {
            label: t.dasha.mahadasha,
            lord: planetName(dashas.current_md.lord),
            start: dashas.current_md.start,
            end: dashas.current_md.end,
            color: "var(--gold-bright)",
          },
          dashas.current_ad && {
            label: t.dasha.antardasha,
            lord: planetName(dashas.current_ad.lord),
            start: dashas.current_ad.start,
            end: dashas.current_ad.end,
            color: "var(--text-high)",
          },
          dashas.current_pd && {
            label: t.dasha.pratyantardasha,
            lord: planetName(dashas.current_pd.lord),
            start: dashas.current_pd.start,
            end: dashas.current_pd.end,
            color: "var(--text-mid)",
          },
          dashas.current_sd && {
            label: t.dasha.sookshma,
            lord: planetName(dashas.current_sd.lord),
            start: dashas.current_sd.start,
            end: dashas.current_sd.end,
            color: "var(--accent)",
          },
        ].filter(Boolean) as CurrentCard[])
      : ([
          extSystem?.current_md && {
            label: t.dasha.mahadasha,
            lord: extSystem.current_md.yogini
              ? `${extSystem.current_md.yogini} (${planetName(extSystem.current_md.lord)})`
              : planetName(extSystem.current_md.lord),
            start: extSystem.current_md.start,
            end: extSystem.current_md.end,
            color: "var(--gold-bright)",
          },
          extSystem?.current_ad && {
            label: t.dasha.antardasha,
            lord: extSystem.current_ad.yogini
              ? `${extSystem.current_ad.yogini} (${planetName(extSystem.current_ad.lord)})`
              : planetName(extSystem.current_ad.lord),
            start: extSystem.current_ad.start,
            end: extSystem.current_ad.end,
            color: "var(--text-high)",
          },
          extCurrentPd && {
            label: t.dasha.pratyantardasha,
            lord: extCurrentPd.yogini
              ? `${extCurrentPd.yogini} (${planetName(extCurrentPd.lord)})`
              : planetName(extCurrentPd.lord),
            start: extCurrentPd.start,
            end: extCurrentPd.end,
            color: "var(--text-mid)",
          },
        ].filter(Boolean) as CurrentCard[]);

  const systems: { id: SystemId; label: string }[] = [
    { id: "vimshottari", label: t.dasha.vimshottariLabel },
    { id: "yogini", label: t.dasha.yoginiLabel },
    { id: "tribhagi", label: t.dasha.tribhagiLabel },
  ];
  const levelLabels = [t.dasha.mahadashaShort, t.dasha.antardashaShort, t.dasha.pratyantardashaShort, t.dasha.sookshmaShort];
  const currentPath = currentCards.map((card) => `${card.lord} ${card.label.replace(/ \(.*\)$/, "")}`).join(" · ");

  const onSystemKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = systems[(index + delta + systems.length) % systems.length];
    setSystem(next.id);
    document.getElementById(`dasha-system-${next.id}`)?.focus();
  };

  return (
    <div className="timing-stack">
      <div className="timing-toolbar">
        <div className="segmented" role="tablist" aria-label={t.dasha.dashaSystem}>
          {systems.map((item, index) => (
            <button
              key={item.id}
              id={`dasha-system-${item.id}`}
              type="button"
              role="tab"
              aria-selected={system === item.id}
              tabIndex={system === item.id ? 0 : -1}
              onClick={() => setSystem(item.id)}
              onKeyDown={(event) => onSystemKeyDown(event, index)}
              className={`chip${system === item.id ? " active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {system !== "vimshottari" && extLoading && (
        <div className="skeleton dasha-skeleton" role="status" aria-label={t.dasha.loading} />
      )}
      {system !== "vimshottari" && extError && !extLoading && (
        <ErrorRetryState message={extError} onRetry={() => setExtRetryTick((v) => v + 1)} />
      )}
      {system !== "vimshottari" && !extLoading && !extError && extSystem && rows.length === 0 && (
        <p className="timing-small">{t.dasha.noPeriods}</p>
      )}

      {(system === "vimshottari" || (extSystem && !extLoading)) && (
        <>
          <div className="card timing-card">
            <div className="timing-row-between">
              <div>
                <h3 className="timing-heading">
                  <Clock size={18} color="var(--gold-vivid)" aria-hidden="true" />
                  {system === "vimshottari" ? t.dasha.title : system === "yogini" ? t.dasha.yoginiTitle : t.dasha.tribhagiTitle}
                </h3>
                <p className="timing-subtitle">{t.dasha.runningNow}</p>
              </div>
              {system === "vimshottari" && (
                <div className="timing-badge-row">
                  <span className="badge badge-gold">
                    {t.dasha.birthNakshatra}: {nakLabel(dashas.birth_nakshatra)} ({planetName(dashas.birth_nakshatra_lord)})
                  </span>
                  <span className="badge">
                    {t.dasha.balance}: {planetName(dashas.balance_lord)} ({num(dashas.balance_years.toFixed(2))} {t.dasha.years})
                  </span>
                </div>
              )}
              {system !== "vimshottari" && extSystem && (
                <div className="timing-badge-row">
                  {system === "yogini" && extSystem.starting_yogini && (
                    <span className="badge badge-gold">
                      {t.dasha.startingYogini}: {extSystem.starting_yogini}
                    </span>
                  )}
                  <span className="badge">
                    {t.dasha.cycleYears.replace("{years}", num(extSystem.total_cycle_years))}
                  </span>
                </div>
              )}
            </div>

            {currentPath && (
              <p className="dasha-current-path">
                <strong>{t.dasha.currentPath}:</strong> {currentPath}
              </p>
            )}

            <div className="timing-grid">
              {currentCards.map((card) => {
                const pct = progressOf(card.start, card.end);
                const now = Date.now();
                const status = now < parseDate(card.start)
                  ? t.dasha.startsOn.replace("{date}", num(card.start.slice(0, 10)))
                  : now >= parseDate(card.end)
                    ? t.dasha.ended
                    : remaining(card.end);
                const running = now >= parseDate(card.start) && now < parseDate(card.end);
                return (
                  <div key={card.label} className="current-period-card">
                    <div className="current-period-head">
                      <span className="dasha-level">{card.label.replace(/ \(.*\)$/, "")}</span>
                      {running && <span className="badge badge-gold">{t.dasha.activeNow}</span>}
                    </div>
                    <h4 className="current-period-lord" style={{ color: card.color }}>{card.lord}</h4>
                    {running ? (
                      <>
                        <div
                          className="period-progress"
                          role="progressbar"
                          aria-label={`${card.lord} ${card.label}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(pct)}
                        >
                          <div className="period-progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="timing-muted">{num(pct.toFixed(0))}%</p>
                      </>
                    ) : (
                      <p className="timing-muted">{status}</p>
                    )}
                    <p className="timing-date">{num(card.start.slice(0, 10))} → {num(card.end.slice(0, 10))}</p>
                    {running && <p className="timing-muted">{status}</p>}
                  </div>
                );
              })}
            </div>
          </div>

          <LifeTimelineStrip
            rows={rows}
            labels={{ title: t.dasha.lifeTimeline, hint: t.dasha.clickPeriod, today: t.dasha.today, now: t.dasha.now, level: t.dasha.mahadashaShort }}
            onSelect={jumpToRow}
            parseDate={parseDate}
            num={num}
          />

          <div className="card timing-card">
            <h4 className="timing-section-title">{t.dasha.timelineTree}</h4>
            <p className="timing-muted dasha-tree-hint">{t.dasha.treeHint}</p>
            {currentPath && (
              <p className="dasha-current-path">
                <strong>{t.dasha.currentPath}:</strong> {currentPath}
              </p>
            )}
            {rows.length === 0 ? (
              <p className="timing-small">{t.dasha.noPeriods}</p>
            ) : (
            <div className="dasha-tree">
              {rows.map((row) => {
                const isExpanded = expandedMds.has(row.key);
                const age = ageAt(row.start);
                const rowName = `${row.title} ${levelLabels[0]}`;
                return (
                  <div
                    key={row.key}
                    ref={(el) => {
                      if (el) rowRefs.current.set(row.key, el);
                      else rowRefs.current.delete(row.key);
                    }}
                    className={`period-row${row.isCurrent ? " is-current" : ""}`}
                  >
                    <button
                      type="button"
                      className="dasha-row-button"
                      onClick={() => toggleExpanded(setExpandedMds, row.key)}
                      aria-expanded={isExpanded}
                      aria-current={row.isCurrent ? "true" : undefined}
                      aria-label={(isExpanded ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace("{name}", rowName)}
                    >
                      <span className="dasha-row-main">
                        {isExpanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                        <span className="dasha-row-title">{row.title}</span>
                        <span className="dasha-level">{levelLabels[0]}</span>
                        {age && <span className="timing-muted">{age}</span>}
                      </span>
                      <span className="timing-date">
                        {num(row.start.slice(0, 10))} → {num(row.end.slice(0, 10))}
                        {row.durationYears ? ` (${num(row.durationYears.toFixed(1))} ${t.dasha.years})` : ""}
                      </span>
                    </button>

                    {isExpanded && (row.subs?.length ?? 0) > 0 && (
                      <div className="dasha-tree-children">
                        {row.subs!.map((sub) => {
                          const subKey = sub.key;
                          const subOpen = expandedSubs.has(subKey);
                          const hasPds = (sub.subs?.length ?? 0) > 0;
                          const subName = `${sub.title} ${levelLabels[1]}`;
                          const subMain = (
                            <span className="dasha-row-main">
                              {hasPds ? (
                                subOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />
                              ) : (
                                <span className="dasha-chevron-spacer" aria-hidden="true" />
                              )}
                              <span className="dasha-row-title">{sub.title}</span>
                              <span className="dasha-level">{levelLabels[1]}</span>
                              {sub.isCurrent && <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>}
                            </span>
                          );
                          const subDate = (
                            <span className="timing-date">{num(sub.start.slice(0, 10))} → {num(sub.end.slice(0, 10))}</span>
                          );
                          return (
                            <div key={subKey} className={`period-row${sub.isCurrent ? " is-current" : ""}${subOpen ? " is-open" : ""}`}>
                              {hasPds ? (
                                <button
                                  type="button"
                                  className="dasha-row-button compact"
                                  onClick={() => toggleExpanded(setExpandedSubs, subKey)}
                                  aria-expanded={subOpen}
                                  aria-current={sub.isCurrent ? "true" : undefined}
                                  aria-label={(subOpen ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace("{name}", subName)}
                                >
                                  {subMain}
                                  {subDate}
                                </button>
                              ) : (
                                <div className="dasha-row-button compact dasha-row-static">
                                  {subMain}
                                  {subDate}
                                </div>
                              )}

                              {subOpen && hasPds && (
                                <div className="dasha-tree-children level-2">
                                  {sub.subs!.map((pd) => {
                                    const pdKey = pd.key;
                                    const pdOpen = expandedPds.has(pdKey);
                                    const hasSds = (pd.subs?.length ?? 0) > 0;
                                    const pdName = `${pd.title} ${levelLabels[2]}`;
                                    const pdMain = (
                                      <span className="dasha-row-main">
                                        {hasSds ? (
                                          pdOpen ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />
                                        ) : (
                                          <span className="dasha-chevron-spacer" aria-hidden="true" />
                                        )}
                                        <span className="dasha-row-title">{pd.title}</span>
                                        <span className="dasha-level">{levelLabels[2]}</span>
                                        {pd.isCurrent && <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>}
                                      </span>
                                    );
                                    const pdDate = (
                                      <span className="timing-date">{num(pd.start.slice(0, 10))} → {num(pd.end.slice(0, 10))}</span>
                                    );
                                    return (
                                      <div key={pdKey} className={`period-row${pd.isCurrent ? " is-current" : ""}${pdOpen ? " is-open" : ""}`}>
                                        {hasSds ? (
                                          <button
                                            type="button"
                                            className="dasha-row-button compact"
                                            onClick={() => toggleExpanded(setExpandedPds, pdKey)}
                                            aria-expanded={pdOpen}
                                            aria-current={pd.isCurrent ? "true" : undefined}
                                            aria-label={(pdOpen ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace("{name}", pdName)}
                                          >
                                            {pdMain}
                                            {pdDate}
                                          </button>
                                        ) : (
                                          <div className="dasha-row-button compact dasha-row-static">
                                            {pdMain}
                                            {pdDate}
                                          </div>
                                        )}

                                        {pdOpen && hasSds && (
                                          <div className="dasha-sookshma-grid">
                                            {pd.subs!.map((sd, sdIdx) => (
                                              <div
                                                key={`${sd.title}-${sd.start}-${sdIdx}`}
                                                className={`period-row dasha-sookshma-tile${sd.isCurrent ? " is-current" : ""}`}
                                                aria-current={sd.isCurrent ? "true" : undefined}
                                              >
                                                <div className="dasha-row-main">
                                                  <span className="dasha-row-title">{sd.title}</span>
                                                  <span className="dasha-level">{levelLabels[3]}</span>
                                                  {sd.isCurrent && <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>}
                                                </div>
                                                <div className="timing-date">{num(sd.start.slice(0, 10))} → {num(sd.end.slice(0, 10))}</div>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                  <p className="timing-muted dasha-sookshma-hint">{t.dasha.sookshmaNote}</p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

