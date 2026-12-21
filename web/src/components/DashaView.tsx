"use client";

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { VimshottariData, BirthDataInput, ChartData } from "@/lib/types";
import {
  ExtendedDashasReport,
  ExtendedDashaPeriod,
  ExtendedDashaSystem,
  fetchExtendedDashas,
} from "@/lib/api";
import { ErrorRetryState } from "@/ui/ErrorRetryState";
import { EmptyState } from "@/components/EmptyState";
import { DashaPrintView } from "@/components/DashaPrintView";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  CornerDownRight,
  Download,
  Info,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useDateMode } from "@/context/DateModeContext";
import { en } from "@/lib/i18n/dictionaries/en";
import {
  attachLazySubs,
  buildSookshmaPeriods,
  buildVimshottariRows,
  canExpandSookshma,
  canonicalPlanetName,
  currentDashaPath,
  pickCurrentPathRows,
  toggleExpandedKey,
  type CurrentDashaPath,
  type DashaCycle,
  type DashaTreePdRow,
  type DashaTreeRow,
  type DashaTreeSdRow,
} from "@/lib/dashaTree";

interface Props {
  dashas?: VimshottariData;
  birth?: BirthDataInput;
  chart?: ChartData | null;
  onNavigateToChart?: () => void;
  system?: SystemId;
  onSystemChange?: (system: SystemId) => void;
  isLoading?: boolean;
  /** Reports the running path label so the workspace can show a sticky bar. */
  onCurrentPathChange?: (path: string | null) => void;
}

export interface DashaViewHandle {
  /** Open the running path and scroll to it. */
  jumpToNow: () => void;
}

type SystemId = "vimshottari" | "yogini" | "tribhagi";
type TreeViewMode = "full" | "current";

interface PeriodDetail {
  key: string;
  name: string;
  level: string;
  start: string;
  end: string;
}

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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function scrollToPeriod(el: Element | null | undefined, block: ScrollLogicalPosition = "center") {
  if (!el) return;
  // A period row can wrap its whole expanded subtree. Scroll to the row's own
  // header line so the period title stays in view, not its last child.
  const target = el.matches?.(".period-row")
    ? el.querySelector(":scope > .dasha-row-line") ?? el
    : el;
  target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block });
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function shortTimelineTitle(title: string): string {
  return title.replace(" Mahadasha", "").replace(" महादशा", "");
}

interface TimelineLabels {
  title: string;
  hint: string;
  zoomHint: string;
  today: string;
  now: string;
  level: string;
  antardasha: string;
  back: string;
  openInTree: string;
  noAntardashas: string;
  zoomAria: string;
}

function LifeTimelineStrip({
  rows,
  labels,
  onOpenInTree,
  parseDate: parse,
  fmtDate,
  fmtYear,
}: {
  rows: DashaTreeRow[];
  labels: TimelineLabels;
  onOpenInTree: (mdKey: string, adKey: string | null) => void;
  parseDate: (s: string) => number;
  fmtDate: (value?: string | null, fallback?: string) => string;
  fmtYear: (year: number | string) => string;
}) {
  const [zoomedKey, setZoomedKey] = useState<string | null>(null);
  if (rows.length === 0) return null;
  const nowMs = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const zoomed = zoomedKey ? rows.find((row) => row.key === zoomedKey) ?? null : null;

  if (zoomed) {
    const shortTitle = shortTimelineTitle(zoomed.title);
    const ads = zoomed.subs ?? [];
    return (
      <div className="card timing-card life-timeline-zoomed">
        <div className="life-timeline-head">
          <button type="button" className="chip life-zoom-back" onClick={() => setZoomedKey(null)}>
            <ArrowLeft size={13} aria-hidden="true" />
            <span>{labels.back}</span>
          </button>
          <div className="life-zoom-title">
            <h4 className="timing-section-title">
              {shortTitle} · {labels.level}
            </h4>
            <span className="timing-muted timing-mono">
              {fmtDate(zoomed.start)} → {fmtDate(zoomed.end)}
            </span>
          </div>
          <span className="today-marker" aria-label={`${labels.today}: ${fmtDate(today)}`}>
            {labels.today} · {fmtDate(today)}
          </span>
          <button
            type="button"
            className="chip life-zoom-open-tree"
            onClick={() => onOpenInTree(zoomed.key, null)}
          >
            <CornerDownRight size={13} aria-hidden="true" />
            <span>{labels.openInTree}</span>
          </button>
        </div>
        <p className="timing-muted life-zoom-hint">{labels.zoomHint}</p>
        {ads.length === 0 ? (
          <p className="timing-small">{labels.noAntardashas}</p>
        ) : (
          <div
            className="life-timeline-zoom-track"
            role="group"
            aria-label={`${shortTitle} ${labels.antardasha}`}
          >
            {ads.map((ad) => {
              const adStart = parse(ad.start);
              const adEnd = parse(ad.end);
              const days = Math.max(1, (adEnd - adStart) / DAY_MS);
              const pct = ad.isCurrent ? progressOf(ad.start, ad.end) : 0;
              return (
                <button
                  key={ad.key}
                  type="button"
                  onClick={() => onOpenInTree(zoomed.key, ad.key)}
                  aria-current={ad.isCurrent ? "step" : undefined}
                  aria-label={`${ad.title} ${labels.antardasha}, ${fmtDate(ad.start)} – ${fmtDate(ad.end)}${
                    ad.isCurrent ? `, ${labels.today}` : ""
                  }. ${labels.openInTree}`}
                  className={`life-zoom-seg${ad.isCurrent ? " is-current" : ""}`}
                  style={{ flexGrow: Math.max(days, 30) }}
                >
                  <span className="life-zoom-seg-name">{ad.title}</span>
                  <span className="life-zoom-seg-date timing-mono">
                    {fmtDate(ad.start)} – {fmtDate(ad.end)}
                  </span>
                  {ad.isCurrent && (
                    <>
                      <span className="badge badge-gold life-zoom-now-badge">{labels.now}</span>
                      <span className="life-timeline-progress" aria-hidden="true">
                        <div style={{ width: `${pct.toFixed(1)}%` }} />
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="card timing-card">
      <div className="life-timeline-head">
        <h4 className="timing-section-title">{labels.title}</h4>
        <span className="today-marker" aria-label={`${labels.today}: ${fmtDate(today)}`}>
          {labels.today} · {fmtDate(today)}
        </span>
        <span className="timing-muted">{labels.hint}</span>
      </div>
      <div className="life-timeline-track" role="group" aria-label={labels.title}>
        {rows.map((row) => {
          const sMs = parse(row.start);
          const eMs = parse(row.end);
          const pct =
            row.isCurrent && eMs > sMs
              ? Math.min(100, Math.max(0, ((nowMs - sMs) / (eMs - sMs)) * 100))
              : 0;
          const shortTitle = shortTimelineTitle(row.title);
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => setZoomedKey(row.key)}
              aria-current={row.isCurrent ? "step" : undefined}
              aria-label={`${shortTitle} ${labels.level}, ${fmtDate(row.start)} – ${fmtDate(row.end)}${
                row.isCurrent ? `, ${labels.today}` : ""
              }. ${labels.zoomAria}`}
              className={`life-timeline-card transition-smooth${row.isCurrent ? " is-current" : ""}`}
            >
              <span className="life-timeline-card-top">
                <span className="life-timeline-name">{shortTitle}</span>
                {row.isCurrent && <span className="badge badge-gold">{labels.now}</span>}
              </span>
              <span className="dasha-level">{labels.level}</span>
              <span className="life-timeline-years timing-mono">
                {fmtYear(row.start.slice(0, 4))}–{fmtYear(row.end.slice(0, 4))}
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

function PeriodDetailCard({
  detail,
  ageText,
  remainingText,
  fmtDate,
  num,
  isNe,
  labels,
  onClose,
}: {
  detail: PeriodDetail;
  ageText: string | null;
  remainingText: string;
  fmtDate: (value?: string | null, fallback?: string) => string;
  num: (value: number | string) => string;
  isNe: boolean;
  labels: {
    title: string;
    now: string;
    ended: string;
    startsOn: string;
    copy: string;
    copied: string;
    copyFailed: string;
    close: string;
  };
  onClose: () => void;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const now = Date.now();
  const startMs = parseDate(detail.start);
  const endMs = parseDate(detail.end);
  const running = now >= startMs && now < endMs;
  const pct = progressOf(detail.start, detail.end);
  const status = running
    ? `${remainingText} · ${num(pct.toFixed(0))}%`
    : now < startMs
      ? labels.startsOn.replace("{date}", fmtDate(detail.start))
      : labels.ended;

  const handleCopy = async () => {
    const text = `${detail.name} (${detail.level}): ${fmtDate(detail.start)} → ${fmtDate(detail.end)}${
      ageText ? ` · ${ageText}` : ""
    }`;
    const ok = await copyText(text);
    setCopyState(ok ? "copied" : "failed");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState("idle"), 2000);
  };

  return (
    <aside className="dasha-detail-card" role="region" aria-label={labels.title} aria-live="polite">
      <div className="dasha-detail-head">
        <div>
          <span className="dasha-level">{detail.level}</span>
          {running && <span className="badge badge-gold dasha-now-badge">{labels.now}</span>}
        </div>
        <button type="button" className="dasha-detail-close" onClick={onClose} aria-label={labels.close}>
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <h4 className="dasha-detail-title">{detail.name}</h4>
      <p className="timing-date dasha-detail-dates">
        {fmtDate(detail.start)} → {fmtDate(detail.end)}
      </p>
      {ageText && <p className="timing-muted dasha-detail-age">{ageText}</p>}
      {running && (
        <div
          className="period-progress"
          role="progressbar"
          aria-label={`${detail.name} ${detail.level}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
        >
          <div className="period-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="timing-muted">{status}</p>
      <button type="button" className="native-btn dasha-detail-copy" onClick={handleCopy}>
        {copyState === "copied" ? (
          <Check size={13} aria-hidden="true" />
        ) : (
          <Copy size={13} aria-hidden="true" />
        )}
        <span>
          {copyState === "copied"
            ? labels.copied
            : copyState === "failed"
              ? labels.copyFailed
              : labels.copy}
        </span>
      </button>
      {copyState === "failed" && (
        <span className="timing-muted" role="status">
          {isNe ? "ब्राउजरले कपी अनुमति दिएन।" : "The browser blocked clipboard access."}
        </span>
      )}
    </aside>
  );
}

export const DashaView = React.forwardRef<DashaViewHandle, Props>(function DashaView(
  { dashas, birth, onNavigateToChart, system: controlledSystem, onSystemChange, isLoading, onCurrentPathChange },
  ref,
) {
  const { t, lang, num } = useLanguage();
  const { fmtDate, fmtYear } = useDateMode();
  const isNe = lang === "ne";
  const nakLabel = (name: string) => {
    if (!isNe) return name;
    const idx = en.nakshatras.names.indexOf(name);
    return (idx >= 0 ? t.nakshatras.names[idx] : undefined) || name;
  };
  const [internalSystem, setInternalSystem] = useState<SystemId>("vimshottari");
  const system = controlledSystem ?? internalSystem;
  const setSystem = (next: SystemId) => {
    setInternalSystem(next);
    onSystemChange?.(next);
  };
  // Every level opens independently: opening one row never collapses
  // another, so the reader can compare periods side by side.
  const [expandedMds, setExpandedMds] = useState<Set<string>>(() => new Set());
  const [expandedSubs, setExpandedSubs] = useState<Set<string>>(() => new Set());
  const [expandedPds, setExpandedPds] = useState<Set<string>>(() => new Set());
  const [extendedData, setExtendedData] = useState<ExtendedDashasReport | null>(null);
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const [extRetryTick, setExtRetryTick] = useState(0);
  const [viewMode, setViewMode] = useState<TreeViewMode>("full");
  const [detail, setDetail] = useState<PeriodDetail | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const currentPathRef = useRef<HTMLDivElement | null>(null);
  const treeRef = useRef<HTMLDivElement | null>(null);
  const printRootElRef = useRef<HTMLElement | null>(null);
  const printTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const planetName = useCallback(
    (lord: string): string => {
      const key = canonicalPlanetName(lord);
      return isNe ? t.planets.names[key as keyof typeof t.planets.names] || key : key;
    },
    [isNe, t],
  );

  // Both legacy Tribhagi modes compute the same classical 40-year cycle, so
  // the view uses one Tribhagi dataset.
  const extSystemForKeys: ExtendedDashaSystem | null = extendedData
    ? system === "yogini"
      ? extendedData.yogini
      : extendedData.tribhagi_balanced
    : null;
  const extCurrentPd = extSystemForKeys?.current_pd ?? null;

  // Open the running period's path (Mahadasha -> Antardasha -> Pratyantardasha)
  // as soon as a chart or system loads, so the current period is never hidden.
  const currentTreeKeys = useMemo<CurrentDashaPath | null>(() => {
    if (system === "vimshottari") {
      return currentDashaPath(dashas);
    }
    if (!extSystemForKeys) return null;
    const ext = extSystemForKeys;
    const mdIdx = ext.mahadashas.findIndex(
      (md) => ext.current_md && md.lord === ext.current_md.lord && md.start === ext.current_md.start,
    );
    if (mdIdx < 0) return null;
    const md = ext.mahadashas[mdIdx];
    const mdKey = `ext-${mdIdx}-${md.start}`;
    const adIdx = (md.subs ?? []).findIndex(
      (ad) => ext.current_ad && ad.lord === ext.current_ad.lord && ad.start === ext.current_ad.start,
    );
    if (adIdx < 0) return { mdKey, adKey: null, pdKey: null };
    const ad = md.subs![adIdx];
    const adKey = `${mdKey}-ad-${adIdx}`;
    const pdIdx = (ad.subs ?? []).findIndex(
      (pd) => ext.current_pd && pd.lord === ext.current_pd.lord && pd.start === ext.current_pd.start,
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
    key: string,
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

  useEffect(() => {
    setDetail(null);
  }, [system, birth]);

  useEffect(() => {
    if (!detail) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetail(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  type CurrentCard = { label: string; lord: string; start: string; end: string; color: string };
  const currentCards = useMemo<CurrentCard[]>(() => {
    if (!dashas) return [];
    if (system === "vimshottari") {
      return [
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
      ].filter(Boolean) as CurrentCard[];
    }
    const ext = extSystemForKeys;
    return [
      ext?.current_md && {
        label: t.dasha.mahadasha,
        lord: ext.current_md.yogini
          ? `${ext.current_md.yogini} (${planetName(ext.current_md.lord)})`
          : planetName(ext.current_md.lord),
        start: ext.current_md.start,
        end: ext.current_md.end,
        color: "var(--gold-bright)",
      },
      ext?.current_ad && {
        label: t.dasha.antardasha,
        lord: ext.current_ad.yogini
          ? `${ext.current_ad.yogini} (${planetName(ext.current_ad.lord)})`
          : planetName(ext.current_ad.lord),
        start: ext.current_ad.start,
        end: ext.current_ad.end,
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
    ].filter(Boolean) as CurrentCard[];
  }, [dashas, system, extSystemForKeys, extCurrentPd, planetName, t]);

  const currentPath = currentCards
    .map((card) => `${card.lord} ${card.label.replace(/ \(.*\)$/, "")}`)
    .join(" · ");

  useEffect(() => {
    onCurrentPathChange?.(currentPath || null);
  }, [currentPath, onCurrentPathChange]);

  useEffect(
    () => () => {
      onCurrentPathChange?.(null);
    },
    [onCurrentPathChange],
  );

  const jumpToNow = useCallback(() => {
    const path = currentTreeKeys;
    if (!path?.mdKey) return;
    if (viewMode === "current") {
      window.requestAnimationFrame(() => scrollToPeriod(currentPathRef.current, "center"));
      return;
    }
    setExpandedMds((prev) => new Set(prev).add(path.mdKey!));
    if (path.adKey) setExpandedSubs((prev) => new Set(prev).add(path.adKey!));
    if (path.pdKey) setExpandedPds((prev) => new Set(prev).add(path.pdKey!));
    const targetKey = path.pdKey ?? path.adKey ?? path.mdKey;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        // Deepest running row first, so the reader lands on the running period,
        // not only on the top of its Mahadasha.
        scrollToPeriod(rowRefs.current.get(targetKey), "center");
      });
    });
  }, [currentTreeKeys, viewMode]);

  useImperativeHandle(ref, () => ({ jumpToNow }), [jumpToNow]);

  const cleanupPrint = useCallback(() => {
    document.body.classList.remove("printing-dasha");
    if (printRootElRef.current) {
      printRootElRef.current.remove();
      printRootElRef.current = null;
    }
    if (printTimeoutRef.current) {
      clearTimeout(printTimeoutRef.current);
      printTimeoutRef.current = null;
    }
    setPrinting(false);
    setPrintRoot(null);
  }, []);

  useEffect(() => {
    const onAfterPrint = () => cleanupPrint();
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("afterprint", onAfterPrint);
      document.body.classList.remove("printing-dasha");
      if (printRootElRef.current) {
        printRootElRef.current.remove();
        printRootElRef.current = null;
      }
      if (printTimeoutRef.current) clearTimeout(printTimeoutRef.current);
    };
  }, [cleanupPrint]);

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
  const extCycle: DashaCycle = system === "yogini" ? "yogini" : "vimshottari";

  const vimRows: DashaTreeRow[] = buildVimshottariRows(dashas, (lord, level) =>
    level === 0
      ? isNe
        ? `${planetName(lord)} महादशा`
        : `${planetName(lord)} Mahadasha`
      : planetName(lord),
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
              const pdRow: DashaTreePdRow = {
                key: pdKey,
                title: pd.yogini ? `${pd.yogini} (${planetName(pd.lord)})` : planetName(pd.lord),
                start: pd.start,
                end: pd.end,
                isCurrent:
                  extCurrentPd?.lord === pd.lord && extCurrentPd?.start === pd.start,
                hasChildren: Boolean(pd.subs?.length) || canExpandSookshma(pd, extCycle),
              };
              // Sookshma rows for Yogini/Tribhagi PDs are also built on demand.
              return attachLazySubs(pdRow, () => {
                const sds: { lord: string; yogini?: string; start: string; end: string }[] = pd.subs?.length
                  ? pd.subs.map((sd) => ({
                      lord: sd.lord,
                      yogini: sd.yogini,
                      start: sd.start,
                      end: sd.end,
                    }))
                  : buildSookshmaPeriods(pd, extCycle);
                return sds.map((sd, sdIdx) => ({
                  key: `${pdKey}-sd-${sdIdx}`,
                  title: sd.yogini
                    ? `${sd.yogini} (${planetName(sd.lord)})`
                    : planetName(sd.lord),
                  start: sd.start,
                  end: sd.end,
                  isCurrent: false,
                }));
              });
            }),
          };
        }),
      };
    },
  );

  const rows = system === "vimshottari" ? vimRows : extRows;
  const levelLabels = [
    t.dasha.mahadashaShort,
    t.dasha.antardashaShort,
    t.dasha.pratyantardashaShort,
    t.dasha.sookshmaShort,
  ];

  const openDetail = (key: string, name: string, level: string, start: string, end: string) => {
    setDetail((prev) => (prev?.key === key ? null : { key, name, level, start, end }));
  };
  const withLevel = (title: string, level: string) =>
    title.endsWith(level) ? title : `${title} ${level}`;
  const infoLabel = (name: string) =>
    isNe ? `${name} विवरण हेर्नुहोस्` : `Show details for ${name}`;

  const openInTree = (mdKey: string, adKey: string | null) => {
    setViewMode("full");
    setExpandedMds((prev) => new Set(prev).add(mdKey));
    if (adKey) setExpandedSubs((prev) => new Set(prev).add(adKey));
    const targetKey = adKey ?? mdKey;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        scrollToPeriod(rowRefs.current.get(targetKey), "center");
      });
    });
  };

  const onSystemKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = systems[(index + delta + systems.length) % systems.length];
    setSystem(next.id);
    document.getElementById(`dasha-system-${next.id}`)?.focus();
  };

  const handleTreeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const toggle = target.closest<HTMLButtonElement>("[data-dasha-toggle]");
    if (!toggle) return;
    const tree = treeRef.current;
    if (!tree) return;
    const key = event.key;
    if (
      key !== "ArrowDown" &&
      key !== "ArrowUp" &&
      key !== "ArrowRight" &&
      key !== "ArrowLeft" &&
      key !== "Home" &&
      key !== "End"
    ) {
      return;
    }
    const toggles = Array.from(tree.querySelectorAll<HTMLButtonElement>("[data-dasha-toggle]"));
    const index = toggles.indexOf(toggle);
    if (index < 0) return;
    const expanded = toggle.getAttribute("aria-expanded") === "true";

    if (key === "ArrowDown") {
      event.preventDefault();
      toggles[Math.min(toggles.length - 1, index + 1)]?.focus();
    } else if (key === "ArrowUp") {
      event.preventDefault();
      toggles[Math.max(0, index - 1)]?.focus();
    } else if (key === "Home") {
      event.preventDefault();
      toggles[0]?.focus();
    } else if (key === "End") {
      event.preventDefault();
      toggles[toggles.length - 1]?.focus();
    } else if (key === "ArrowRight") {
      event.preventDefault();
      if (!expanded) {
        toggle.click();
        window.setTimeout(() => {
          const row = toggle.closest(".period-row");
          row?.querySelector<HTMLButtonElement>(".dasha-tree-children [data-dasha-toggle]")?.focus();
        }, 0);
        return;
      }
      const row = toggle.closest(".period-row");
      row?.querySelector<HTMLButtonElement>(".dasha-tree-children [data-dasha-toggle]")?.focus();
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      if (expanded) {
        toggle.click();
        return;
      }
      const childWrap = toggle.closest(".dasha-tree-children");
      const parentRow = childWrap?.parentElement;
      parentRow?.querySelector<HTMLButtonElement>(".dasha-row-line [data-dasha-toggle]")?.focus();
    }
  };

  const handlePrint = () => {
    if (rows.length === 0 || typeof document === "undefined") return;
    const root = document.createElement("div");
    root.className = "dasha-print-root";
    root.id = "dasha-print-root";
    document.body.appendChild(root);
    printRootElRef.current = root;
    setPrintRoot(root);
    setPrinting(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.body.classList.add("printing-dasha");
        // Fallback in case the browser never fires afterprint.
        printTimeoutRef.current = setTimeout(() => cleanupPrint(), 60000);
        window.print();
      });
    });
  };

  const systems: { id: SystemId; label: string }[] = [
    { id: "vimshottari", label: t.dasha.vimshottariLabel },
    { id: "yogini", label: t.dasha.yoginiLabel },
    { id: "tribhagi", label: t.dasha.tribhagiLabel },
  ];
  const systemTitle =
    system === "vimshottari"
      ? t.dasha.title
      : system === "yogini"
        ? t.dasha.yoginiTitle
        : t.dasha.tribhagiTitle;

  const oneMdKey = currentTreeKeys?.mdKey ?? rows[0]?.key ?? null;
  const oneMdIsCurrent = Boolean(oneMdKey && currentTreeKeys?.mdKey === oneMdKey);
  const oneMdOpen = Boolean(oneMdKey && expandedMds.has(oneMdKey));
  const oneMdLabel = oneMdIsCurrent
    ? oneMdOpen
      ? isNe
        ? "हालको महादशा बन्द गर्नुहोस्"
        : "Collapse current Mahadasha"
      : isNe
        ? "हालको महादशा खोल्नुहोस्"
        : "Expand current Mahadasha"
    : oneMdOpen
      ? isNe
        ? "पहिलो महादशा बन्द गर्नुहोस्"
        : "Collapse first Mahadasha"
      : isNe
        ? "पहिलो महादशा खोल्नुहोस्"
        : "Expand first Mahadasha";

  const timelineLabels: TimelineLabels = {
    title: t.dasha.lifeTimeline,
    hint: isNe
      ? "महादशा थिचेर त्यसका अन्तर्दशाहरू हेर्नुहोस्। सुनौलो कार्डमा आज पर्छ।"
      : "Tap a Mahadasha to zoom into its Antardashas. The gold card contains today.",
    zoomHint: isNe
      ? "कुनै अन्तर्दशा थिचेर त्यो वृक्षमा खोल्नुहोस्।"
      : "Tap an Antardasha to open it in the tree.",
    today: t.dasha.today,
    now: t.dasha.now,
    level: levelLabels[0],
    antardasha: levelLabels[1],
    back: isNe ? "पूरा समयरेखा" : "Back to full timeline",
    openInTree: isNe ? "वृक्षमा खोल्नुहोस्" : "Open in tree",
    noAntardashas: isNe
      ? "यो महादशामा अन्तर्दशा विवरण सूचीबद्ध छैन।"
      : "No Antardasha details are listed for this Mahadasha.",
    zoomAria: isNe ? "जुम गर्न थिच्नुहोस्" : "Tap to zoom",
  };

  const renderSookshmaTiles = (sds: DashaTreeSdRow[], fallbackKey: string) => (
    <div className="dasha-sookshma-grid">
      {sds.map((sd, sdIdx) => {
        const key = sd.key || `${fallbackKey}-sd-${sdIdx}`;
        const name = withLevel(sd.title, levelLabels[3]);
        return (
          <div
            key={`${key}-${sdIdx}`}
            className={`period-row dasha-sookshma-tile${sd.isCurrent ? " is-current" : ""}`}
            aria-current={sd.isCurrent ? "true" : undefined}
          >
            <div className="dasha-row-line">
              <div className="dasha-row-main dasha-sd-main">
                <span className="dasha-row-title">{sd.title}</span>
                <span className="dasha-level">{levelLabels[3]}</span>
                {sd.isCurrent && (
                  <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>
                )}
              </div>
              <button
                type="button"
                className="dasha-info-btn compact"
                onClick={() => openDetail(key, sd.title, levelLabels[3], sd.start, sd.end)}
                aria-label={infoLabel(name)}
                title={infoLabel(name)}
                aria-pressed={detail?.key === key}
              >
                <Info size={12} aria-hidden="true" />
              </button>
            </div>
            <div className="timing-date">
              {fmtDate(sd.start)} → {fmtDate(sd.end)}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderCurrentPathView = () => {
    const pathRows = pickCurrentPathRows(rows, currentTreeKeys);
    const root = pathRows[0];
    if (!root) {
      return (
        <p className="timing-small">
          {isNe
            ? "हाल चलिरहेको दशा भेटिएन। पूरा वृक्ष हेर्नुहोस्।"
            : "No running period was found. Switch to the full tree."}
        </p>
      );
    }
    const ad = root.subs?.[0];
    const pd = ad?.subs?.[0];
    const mdName = withLevel(root.title, levelLabels[0]);
    const adName = ad ? withLevel(ad.title, levelLabels[1]) : "";
    const pdName = pd ? withLevel(pd.title, levelLabels[2]) : "";
    return (
      <div className="dasha-tree dasha-current-view" ref={currentPathRef}>
        <div className={`period-row${root.isCurrent ? " is-current" : ""}`}>
          <div className="dasha-row-line">
            <div className="dasha-row-button dasha-row-static">
              <span className="dasha-row-main">
                <span className="dasha-row-title">{root.title}</span>
                <span className="dasha-level">{levelLabels[0]}</span>
                {ageAt(root.start) && <span className="timing-muted">{ageAt(root.start)}</span>}
              </span>
              <span className="timing-date">
                {fmtDate(root.start)} → {fmtDate(root.end)}
                {root.durationYears
                  ? ` (${num(root.durationYears.toFixed(1))} ${t.dasha.years})`
                  : ""}
              </span>
            </div>
            <button
              type="button"
              className="dasha-info-btn"
              onClick={() => openDetail(root.key, root.title, levelLabels[0], root.start, root.end)}
              aria-label={infoLabel(mdName)}
              title={infoLabel(mdName)}
              aria-pressed={detail?.key === root.key}
            >
              <Info size={14} aria-hidden="true" />
            </button>
          </div>
          {ad && (
            <div className="dasha-tree-children" role="group">
              <div className={`period-row${ad.isCurrent ? " is-current" : ""}`}>
                <div className="dasha-row-line">
                  <div className="dasha-row-button compact dasha-row-static">
                    <span className="dasha-row-main">
                      <span className="dasha-row-title">{ad.title}</span>
                      <span className="dasha-level">{levelLabels[1]}</span>
                      {ad.isCurrent && (
                        <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>
                      )}
                    </span>
                    <span className="timing-date">
                      {fmtDate(ad.start)} → {fmtDate(ad.end)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="dasha-info-btn"
                    onClick={() => openDetail(ad.key, ad.title, levelLabels[1], ad.start, ad.end)}
                    aria-label={infoLabel(adName)}
                    title={infoLabel(adName)}
                    aria-pressed={detail?.key === ad.key}
                  >
                    <Info size={14} aria-hidden="true" />
                  </button>
                </div>
                {pd && (
                  <div className="dasha-tree-children level-2" role="group">
                    <div className={`period-row${pd.isCurrent ? " is-current" : ""}`}>
                      <div className="dasha-row-line">
                        <div className="dasha-row-button compact dasha-row-static">
                          <span className="dasha-row-main">
                            <span className="dasha-row-title">{pd.title}</span>
                            <span className="dasha-level">{levelLabels[2]}</span>
                            {pd.isCurrent && (
                              <span className="badge badge-gold dasha-now-badge">
                                {t.dasha.now}
                              </span>
                            )}
                          </span>
                          <span className="timing-date">
                            {fmtDate(pd.start)} → {fmtDate(pd.end)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="dasha-info-btn"
                          onClick={() =>
                            openDetail(pd.key, pd.title, levelLabels[2], pd.start, pd.end)
                          }
                          aria-label={infoLabel(pdName)}
                          title={infoLabel(pdName)}
                          aria-pressed={detail?.key === pd.key}
                        >
                          <Info size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {pd.subs && pd.subs.length > 0 && (
                        <>
                          {renderSookshmaTiles(pd.subs, pd.key)}
                          <p className="timing-muted dasha-sookshma-hint">{t.dasha.sookshmaNote}</p>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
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
                  {systemTitle}
                </h3>
                <p className="timing-subtitle">{t.dasha.runningNow}</p>
              </div>
              {system === "vimshottari" && (
                <div className="timing-badge-row">
                  <span className="badge badge-gold">
                    {t.dasha.birthNakshatra}: {nakLabel(dashas.birth_nakshatra)} (
                    {planetName(dashas.birth_nakshatra_lord)})
                  </span>
                  <span className="badge">
                    {t.dasha.balance}: {planetName(dashas.balance_lord)} (
                    {num(dashas.balance_years.toFixed(2))} {t.dasha.years})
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
                const status =
                  now < parseDate(card.start)
                    ? t.dasha.startsOn.replace("{date}", fmtDate(card.start))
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
                    <h4 className="current-period-lord" style={{ color: card.color }}>
                      {card.lord}
                    </h4>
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
                    <p className="timing-date">
                      {fmtDate(card.start)} → {fmtDate(card.end)}
                    </p>
                    {running && <p className="timing-muted">{status}</p>}
                  </div>
                );
              })}
            </div>
          </div>

          <LifeTimelineStrip
            key={system}
            rows={rows}
            labels={timelineLabels}
            onOpenInTree={openInTree}
            parseDate={parseDate}
            fmtDate={fmtDate}
            fmtYear={fmtYear}
          />

          <div className="card timing-card">
            <div className="timing-row-between dasha-tree-head">
              <h4 className="timing-section-title">{t.dasha.timelineTree}</h4>
              <div className="dasha-tree-tools">
                <div
                  className="dasha-view-switch segmented"
                  role="group"
                  aria-label={isNe ? "वृक्ष दृश्य" : "Tree view"}
                >
                  <button
                    type="button"
                    className={`chip${viewMode === "current" ? " active" : ""}`}
                    aria-pressed={viewMode === "current"}
                    onClick={() => setViewMode("current")}
                  >
                    {isNe ? "हालको मार्ग" : "Current path"}
                  </button>
                  <button
                    type="button"
                    className={`chip${viewMode === "full" ? " active" : ""}`}
                    aria-pressed={viewMode === "full"}
                    onClick={() => setViewMode("full")}
                  >
                    {isNe ? "पूरा वृक्ष" : "Full tree"}
                  </button>
                </div>
                {viewMode === "full" && oneMdKey && (
                  <button
                    type="button"
                    className="chip dasha-one-md-btn"
                    onClick={() => toggleExpanded(setExpandedMds, oneMdKey)}
                    aria-expanded={oneMdOpen}
                    aria-controls="dasha-tree"
                  >
                    {oneMdLabel}
                  </button>
                )}
                <button
                  type="button"
                  className="chip dasha-pdf-btn"
                  onClick={handlePrint}
                  disabled={rows.length === 0}
                  title={
                    isNe
                      ? "प्रिन्ट डायलग खोल्नुहोस् र 'Save as PDF' छान्नुहोस्"
                      : "Opens the print dialog. Choose 'Save as PDF'."
                  }
                >
                  <Download size={13} aria-hidden="true" />
                  <span>{isNe ? "PDF डाउनलोड" : "Download PDF"}</span>
                </button>
              </div>
            </div>
            <p className="timing-muted dasha-tree-hint">{t.dasha.treeHint}</p>
            {currentPath && (
              <p className="dasha-current-path">
                <strong>{t.dasha.currentPath}:</strong> {currentPath}
              </p>
            )}
            {rows.length === 0 ? (
              <p className="timing-small">{t.dasha.noPeriods}</p>
            ) : viewMode === "current" ? (
              renderCurrentPathView()
            ) : (
              <div
                className="dasha-tree"
                id="dasha-tree"
                role="tree"
                aria-label={t.dasha.timelineTree}
                ref={treeRef}
                onKeyDown={handleTreeKeyDown}
              >
                {rows.map((row) => {
                  const isExpanded = expandedMds.has(row.key);
                  const age = ageAt(row.start);
                  const rowName = withLevel(row.title, levelLabels[0]);
                  return (
                    <div
                      key={row.key}
                      ref={(el) => {
                        if (el) rowRefs.current.set(row.key, el);
                        else rowRefs.current.delete(row.key);
                      }}
                      className={`period-row${row.isCurrent ? " is-current" : ""}${
                        isExpanded ? " is-open" : ""
                      }`}
                    >
                      <div className="dasha-row-line">
                        <button
                          type="button"
                          data-dasha-toggle="true"
                          role="treeitem"
                          aria-level={1}
                          className="dasha-row-button"
                          onClick={() => toggleExpanded(setExpandedMds, row.key)}
                          aria-expanded={isExpanded}
                          aria-selected={row.isCurrent}
                          aria-current={row.isCurrent ? "true" : undefined}
                          aria-label={(isExpanded ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace(
                            "{name}",
                            rowName,
                          )}
                        >
                          <span className="dasha-row-main">
                            {isExpanded ? (
                              <ChevronDown size={15} aria-hidden="true" />
                            ) : (
                              <ChevronRight size={15} aria-hidden="true" />
                            )}
                            <span className="dasha-row-title">{row.title}</span>
                            <span className="dasha-level">{levelLabels[0]}</span>
                            {age && <span className="timing-muted">{age}</span>}
                          </span>
                          <span className="timing-date">
                            {fmtDate(row.start)} → {fmtDate(row.end)}
                            {row.durationYears
                              ? ` (${num(row.durationYears.toFixed(1))} ${t.dasha.years})`
                              : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="dasha-info-btn"
                          onClick={() => openDetail(row.key, row.title, levelLabels[0], row.start, row.end)}
                          aria-label={infoLabel(rowName)}
                          title={infoLabel(rowName)}
                          aria-pressed={detail?.key === row.key}
                        >
                          <Info size={14} aria-hidden="true" />
                        </button>
                      </div>

                      {isExpanded && (row.subs?.length ?? 0) > 0 && (
                        <div className="dasha-tree-children" role="group">
                          {row.subs!.map((sub) => {
                            const subKey = sub.key;
                            const subOpen = expandedSubs.has(subKey);
                            const hasPds = (sub.subs?.length ?? 0) > 0;
                            const subName = withLevel(sub.title, levelLabels[1]);
                            const subMain = (
                              <span className="dasha-row-main">
                                {hasPds ? (
                                  subOpen ? (
                                    <ChevronDown size={14} aria-hidden="true" />
                                  ) : (
                                    <ChevronRight size={14} aria-hidden="true" />
                                  )
                                ) : (
                                  <span className="dasha-chevron-spacer" aria-hidden="true" />
                                )}
                                <span className="dasha-row-title">{sub.title}</span>
                                <span className="dasha-level">{levelLabels[1]}</span>
                                {sub.isCurrent && (
                                  <span className="badge badge-gold dasha-now-badge">{t.dasha.now}</span>
                                )}
                              </span>
                            );
                            const subDate = (
                              <span className="timing-date">
                                {fmtDate(sub.start)} → {fmtDate(sub.end)}
                              </span>
                            );
                            return (
                              <div
                                key={subKey}
                                data-period-key={subKey}
                                ref={(el) => {
                                  if (el) rowRefs.current.set(subKey, el);
                                  else rowRefs.current.delete(subKey);
                                }}
                                className={`period-row${sub.isCurrent ? " is-current" : ""}${
                                  subOpen ? " is-open" : ""
                                }`}
                              >
                                <div className="dasha-row-line">
                                  {hasPds ? (
                                    <button
                                      type="button"
                                      data-dasha-toggle="true"
                                      role="treeitem"
                                      aria-level={2}
                                      className="dasha-row-button compact"
                                      onClick={() => toggleExpanded(setExpandedSubs, subKey)}
                                      aria-expanded={subOpen}
                                      aria-selected={sub.isCurrent}
                                      aria-current={sub.isCurrent ? "true" : undefined}
                                      aria-label={(subOpen ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace(
                                        "{name}",
                                        subName,
                                      )}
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
                                  <button
                                    type="button"
                                    className="dasha-info-btn"
                                    onClick={() =>
                                      openDetail(subKey, sub.title, levelLabels[1], sub.start, sub.end)
                                    }
                                    aria-label={infoLabel(subName)}
                                    title={infoLabel(subName)}
                                    aria-pressed={detail?.key === subKey}
                                  >
                                    <Info size={14} aria-hidden="true" />
                                  </button>
                                </div>

                                {subOpen && hasPds && (
                                  <div className="dasha-tree-children level-2" role="group">
                                    {sub.subs!.map((pd) => {
                                      const pdKey = pd.key;
                                      const pdOpen = expandedPds.has(pdKey);
                                      // hasChildren avoids evaluating the lazy Sookshma getter
                                      // for rows that stay closed.
                                      const hasSds =
                                        pd.hasChildren ?? ((pd.subs?.length ?? 0) > 0);
                                      const pdName = withLevel(pd.title, levelLabels[2]);
                                      const pdMain = (
                                        <span className="dasha-row-main">
                                          {hasSds ? (
                                            pdOpen ? (
                                              <ChevronDown size={13} aria-hidden="true" />
                                            ) : (
                                              <ChevronRight size={13} aria-hidden="true" />
                                            )
                                          ) : (
                                            <span className="dasha-chevron-spacer" aria-hidden="true" />
                                          )}
                                          <span className="dasha-row-title">{pd.title}</span>
                                          <span className="dasha-level">{levelLabels[2]}</span>
                                          {pd.isCurrent && (
                                            <span className="badge badge-gold dasha-now-badge">
                                              {t.dasha.now}
                                            </span>
                                          )}
                                        </span>
                                      );
                                      const pdDate = (
                                        <span className="timing-date">
                                          {fmtDate(pd.start)} → {fmtDate(pd.end)}
                                        </span>
                                      );
                                      return (
                                        <div
                                          key={pdKey}
                                          ref={(el) => {
                                            if (el) rowRefs.current.set(pdKey, el);
                                            else rowRefs.current.delete(pdKey);
                                          }}
                                          data-period-key={pdKey}
                                          className={`period-row${pd.isCurrent ? " is-current" : ""}${
                                            pdOpen ? " is-open" : ""
                                          }`}
                                        >
                                          <div className="dasha-row-line">
                                            {hasSds ? (
                                              <button
                                                type="button"
                                                data-dasha-toggle="true"
                                                role="treeitem"
                                                aria-level={3}
                                                className="dasha-row-button compact"
                                                onClick={() => toggleExpanded(setExpandedPds, pdKey)}
                                                aria-expanded={pdOpen}
                                                aria-selected={pd.isCurrent}
                                                aria-current={pd.isCurrent ? "true" : undefined}
                                                aria-label={(pdOpen ? t.dasha.collapsePeriod : t.dasha.expandPeriod).replace(
                                                  "{name}",
                                                  pdName,
                                                )}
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
                                            <button
                                              type="button"
                                              className="dasha-info-btn"
                                              onClick={() =>
                                                openDetail(pdKey, pd.title, levelLabels[2], pd.start, pd.end)
                                              }
                                              aria-label={infoLabel(pdName)}
                                              title={infoLabel(pdName)}
                                              aria-pressed={detail?.key === pdKey}
                                            >
                                              <Info size={14} aria-hidden="true" />
                                            </button>
                                          </div>

                                          {pdOpen && hasSds && renderSookshmaTiles(pd.subs ?? [], pdKey)}
                                        </div>
                                      );
                                    })}
                                    <p className="timing-muted dasha-sookshma-hint">
                                      {t.dasha.sookshmaNote}
                                    </p>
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

      {detail && (
        <PeriodDetailCard
          detail={detail}
          ageText={ageAt(detail.start)}
          remainingText={remaining(detail.end)}
          fmtDate={fmtDate}
          num={num}
          isNe={isNe}
          labels={{
            title: isNe ? "अवधि विवरण" : "Period details",
            now: t.dasha.now,
            ended: t.dasha.ended,
            startsOn: t.dasha.startsOn,
            copy: isNe ? "विवरण कपी गर्नुहोस्" : "Copy details",
            copied: isNe ? "कपी भयो" : "Copied",
            copyFailed: isNe ? "कपी हुन सकेन" : "Could not copy",
            close: isNe ? "विवरण बन्द गर्नुहोस्" : "Close details",
          }}
          onClose={() => setDetail(null)}
        />
      )}

      {printing &&
        printRoot &&
        typeof document !== "undefined" &&
        createPortal(
          <DashaPrintView
            rows={rows}
            title={systemTitle}
            birth={birth}
            lang={lang}
            fmtDate={fmtDate}
            generatedOn={fmtDate(new Date().toISOString().slice(0, 10))}
          />,
          printRoot,
        )}
    </div>
  );
});

DashaView.displayName = "DashaView";
