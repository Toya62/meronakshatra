"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { VimshottariData, BirthDataInput, ChartData, DashaPeriod } from "@/lib/types";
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

interface Props {
  dashas?: VimshottariData;
  birth?: BirthDataInput;
  chart?: ChartData | null;
  onNavigateToChart?: () => void;
}

type SystemId = "vimshottari" | "yogini" | "tribhagi";

interface RowPeriod {
  key: string;
  title: string;
  start: string;
  end: string;
  durationYears?: number;
  subs?: { title: string; start: string; end: string; isCurrent: boolean }[];
  isCurrent: boolean;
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

export const DashaView: React.FC<Props> = ({ dashas, birth, onNavigateToChart }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const [system, setSystem] = useState<SystemId>("vimshottari");
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [tribhagiVariant, setTribhagiVariant] = useState<"balanced" | "unbalanced">("balanced");
  const [extendedData, setExtendedData] = useState<ExtendedDashasReport | null>(null);
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState<string | null>(null);
  const [extRetryTick, setExtRetryTick] = useState(0);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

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
    setExpandedKey(null);
  }, [birth]);

  const planetName = (lord: string): string =>
    isNe ? t.planets.names[lord as keyof typeof t.planets.names] || lord : lord;

  const birthTime = useMemo(() => {
    if (!birth) return null;
    return new Date(birth.year, birth.month - 1, birth.day, birth.hour, birth.minute).getTime();
  }, [birth]);

  const ageAt = (start: string): string | null => {
    if (birthTime === null) return null;
    const years = (parseDate(start) - birthTime) / (365.25 * DAY_MS);
    if (years < 0) return null;
    const whole = Math.floor(years);
    return isNe ? `उमेर ${num(whole)}` : `age ${whole}`;
  };

  const remaining = (end: string): string => {
    const days = Math.round((parseDate(end) - Date.now()) / DAY_MS);
    if (days <= 0) return isNe ? "सकियो" : "ended";
    if (days < 60) return isNe ? `${num(days)} दिन बाँकी` : `${days} days left`;
    const months = Math.round(days / 30.44);
    if (months < 24) return isNe ? `${num(months)} महिना बाँकी` : `${months} months left`;
    const years = (days / 365.25).toFixed(1);
    return isNe ? `${num(years)} वर्ष बाँकी` : `${years} years left`;
  };

  if (!dashas) {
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

  const extSystem: ExtendedDashaSystem | null = extendedData
    ? system === "yogini"
      ? extendedData.yogini
      : tribhagiVariant === "balanced"
        ? extendedData.tribhagi_balanced
        : extendedData.tribhagi_unbalanced
    : null;

  const vimRows: RowPeriod[] = dashas.mahadashas.map((md: DashaPeriod, idx: number) => {
    const isCurrent = dashas.current_md?.lord === md.lord && dashas.current_md?.start === md.start;
    return {
      key: `vim-${md.lord}-${md.start}-${idx}`,
      title: isNe ? `${planetName(md.lord)} महादशा` : `${md.lord} Mahadasha`,
      start: md.start,
      end: md.end,
      durationYears: md.duration_years,
      isCurrent,
      subs: md.subs?.map((ad) => ({
        title: planetName(ad.lord),
        start: ad.start,
        end: ad.end,
        isCurrent: dashas.current_ad?.lord === ad.lord && dashas.current_ad?.start === ad.start,
      })),
    };
  });

  const extRows: RowPeriod[] = (extSystem?.mahadashas ?? []).slice(0, 16).map(
    (md: ExtendedDashaPeriod, idx: number) => {
      const isCurrent =
        extSystem?.current_md?.lord === md.lord && extSystem?.current_md?.start === md.start;
      const title = md.yogini ? `${md.yogini} (${planetName(md.lord)})` : planetName(md.lord);
      return {
        key: `ext-${idx}-${md.start}`,
        title,
        start: md.start,
        end: md.end,
        durationYears: md.duration_years,
        isCurrent,
        subs: md.subs?.map((ad) => ({
          title: ad.yogini ? `${ad.yogini} (${planetName(ad.lord)})` : planetName(ad.lord),
          start: ad.start,
          end: ad.end,
          isCurrent:
            extSystem?.current_ad?.lord === ad.lord && extSystem?.current_ad?.start === ad.start,
        })),
      };
    }
  );

  const rows = system === "vimshottari" ? vimRows : extRows;

  const jumpToRow = (key: string) => {
    setExpandedKey(key);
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
            color: "var(--cyan-vivid)",
          },
          dashas.current_pd && {
            label: t.dasha.pratyantardasha,
            lord: planetName(dashas.current_pd.lord),
            start: dashas.current_pd.start,
            end: dashas.current_pd.end,
            color: "var(--text-high)",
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
            color: "var(--cyan-vivid)",
          },
        ].filter(Boolean) as CurrentCard[]);

  const totalSpan =
    rows.length > 0 ? parseDate(rows[rows.length - 1].end) - parseDate(rows[0].start) : 0;
  const todayPct =
    rows.length > 0 && totalSpan > 0
      ? Math.min(100, Math.max(0, ((Date.now() - parseDate(rows[0].start)) / totalSpan) * 100))
      : 0;

  const systems: { id: SystemId; label: string }[] = [
    { id: "vimshottari", label: isNe ? "विंशोत्तरी (१२० वर्ष)" : "Vimshottari (120y)" },
    { id: "yogini", label: isNe ? "योगिनी (३६ वर्ष)" : "Yogini (36y)" },
    { id: "tribhagi", label: isNe ? "त्रिभागी (८०/४० वर्ष)" : "Tribhagi (80y/40y)" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }} role="group" aria-label={isNe ? "दशा प्रणाली" : "Dasha system"}>
          {systems.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSystem(s.id)}
              className={`chip${system === s.id ? " active" : ""}`}
              aria-pressed={system === s.id}
            >
              {s.label}
            </button>
          ))}
        </div>
        {system === "tribhagi" && (
          <div style={{ display: "flex", gap: "var(--space-1)" }}>
            <button
              type="button"
              onClick={() => setTribhagiVariant("balanced")}
              className={`chip${tribhagiVariant === "balanced" ? " active" : ""}`}
              aria-pressed={tribhagiVariant === "balanced"}
            >
              {isNe ? "सन्तुलित (८० वर्ष)" : "Balanced (80y)"}
            </button>
            <button
              type="button"
              onClick={() => setTribhagiVariant("unbalanced")}
              className={`chip${tribhagiVariant === "unbalanced" ? " active" : ""}`}
              aria-pressed={tribhagiVariant === "unbalanced"}
            >
              {isNe ? "असन्तुलित (४० वर्ष)" : "Unbalanced (40y)"}
            </button>
          </div>
        )}
      </div>

      {system !== "vimshottari" && extLoading && (
        <div className="skeleton" style={{ height: "220px", borderRadius: "var(--radius-md)" }} />
      )}
      {system !== "vimshottari" && extError && !extLoading && (
        <ErrorRetryState message={extError} onRetry={() => setExtRetryTick((v) => v + 1)} />
      )}

      {(system === "vimshottari" || (extSystem && !extLoading)) && (
        <>
          <div className="card" style={{ padding: "var(--space-5)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)", flexWrap: "wrap", gap: "var(--space-2)" }}>
              <div>
                <h3 style={{ fontSize: "var(--type-heading)", fontWeight: 700, display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--text-high)", margin: 0 }}>
                  <Clock size={18} color="var(--gold-vivid)" aria-hidden="true" />
                  {system === "vimshottari"
                    ? t.dasha.title
                    : system === "yogini"
                      ? isNe
                        ? "योगिनी दशा"
                        : "Yogini Dasha"
                      : isNe
                        ? "त्रिभागी दशा"
                        : "Tribhagi Dasha"}
                </h3>
                <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
                  {isNe ? "हाल चलिरहेको अवधि" : "Period running now"}
                </p>
              </div>
              {system === "vimshottari" && (
                <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  <span className="badge badge-gold">
                    {t.dasha.birthNakshatra}: {dashas.birth_nakshatra} ({planetName(dashas.birth_nakshatra_lord)})
                  </span>
                  <span className="badge badge-cyan">
                    {t.dasha.balance}: {planetName(dashas.balance_lord)} ({num(dashas.balance_years.toFixed(2))} {t.dasha.years})
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--space-4)" }}>
              {currentCards.map((card) => {
                const pct = progressOf(card.start, card.end);
                return (
                  <div
                    key={card.label}
                    style={{
                      background: "var(--bg-subtle)",
                      padding: "var(--space-4)",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--space-1)" }}>
                      <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", letterSpacing: "0.05em" }}>
                        {card.label}
                      </span>
                      <span style={{ fontSize: "var(--type-label)", color: card.color, fontWeight: 700 }}>
                        {num(pct.toFixed(0))}%
                      </span>
                    </div>
                    <h4 style={{ fontSize: "1.2rem", fontWeight: 700, color: card.color, margin: "0 0 var(--space-2)" }}>
                      {card.lord}
                    </h4>
                    <div style={{ width: "100%", height: "6px", background: "var(--border-subtle)", borderRadius: "3px", overflow: "hidden", marginBottom: "var(--space-2)" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: "var(--gold-vivid)" }} />
                    </div>
                    <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", fontFamily: "var(--font-mono)", margin: 0 }}>
                      {num(card.start.slice(0, 10))} → {num(card.end.slice(0, 10))}
                    </p>
                    <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: "2px 0 0" }}>
                      {remaining(card.end)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {rows.length > 0 && (
            <div className="card" style={{ padding: "var(--space-5)" }}>
              <h4 style={{ fontSize: "var(--type-heading)", fontWeight: 700, margin: "0 0 var(--space-3)", color: "var(--text-high)" }}>
                {isNe ? "जीवन रेखा" : "Life timeline"}
              </h4>
              <div style={{ overflowX: "auto", paddingBottom: "4px" }}>
                <div style={{ position: "relative", minWidth: "640px" }}>
                  <div style={{ display: "flex", height: "44px", borderRadius: "var(--radius-sm)", overflow: "hidden", border: "1px solid var(--border-subtle)" }}>
                    {rows.map((row) => {
                      const widthPct =
                        totalSpan > 0
                          ? ((parseDate(row.end) - parseDate(row.start)) / totalSpan) * 100
                          : 0;
                      return (
                        <button
                          key={row.key}
                          type="button"
                          onClick={() => jumpToRow(row.key)}
                          title={`${row.title}: ${row.start.slice(0, 10)} → ${row.end.slice(0, 10)}`}
                          aria-label={`${row.title}: ${row.start.slice(0, 10)} → ${row.end.slice(0, 10)}`}
                          style={{
                            width: `${widthPct}%`,
                            minWidth: "28px",
                            background: row.isCurrent ? "var(--gold-dim)" : "var(--bg-subtle)",
                            border: "none",
                            borderRight: "1px solid var(--border-subtle)",
                            color: row.isCurrent ? "var(--gold-bright)" : "var(--text-mid)",
                            fontSize: "var(--type-micro)",
                            fontWeight: row.isCurrent ? 700 : 500,
                            cursor: "pointer",
                            padding: "2px",
                            overflow: "hidden",
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {widthPct >= 5 ? row.title.replace(" Mahadasha", "").replace(" महादशा", "") : ""}
                        </button>
                      );
                    })}
                  </div>
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      top: "-4px",
                      bottom: "-4px",
                      left: `${todayPct}%`,
                      width: "2px",
                      background: "var(--gold-vivid)",
                    }}
                  />
                </div>
              </div>
              <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", margin: "var(--space-2) 0 0" }}>
                {isNe
                  ? "सुनौलो रेखा आजको दिन हो। कुनै खण्डमा क्लिक गर्दा त्यो महादशा खुल्छ।"
                  : "The gold line is today. Click a segment to open that mahadasha below."}
              </p>
            </div>
          )}

          <div className="card" style={{ padding: "var(--space-5)" }}>
            <h4 style={{ fontSize: "var(--type-heading)", fontWeight: 700, margin: "0 0 var(--space-3)", color: "var(--text-high)" }}>
              {t.dasha.timelineTree}
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              {rows.map((row) => {
                const isExpanded = expandedKey === row.key;
                const age = ageAt(row.start);
                return (
                  <div
                    key={row.key}
                    ref={(el) => {
                      if (el) rowRefs.current.set(row.key, el);
                      else rowRefs.current.delete(row.key);
                    }}
                    style={{
                      background: row.isCurrent ? "var(--gold-dim)" : "var(--bg-subtle)",
                      border: row.isCurrent
                        ? "1px solid var(--gold-border)"
                        : "1px solid var(--border-subtle)",
                      borderRadius: "var(--radius-sm)",
                      overflow: "hidden",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isExpanded ? null : row.key)}
                      aria-expanded={isExpanded}
                      style={{
                        width: "100%",
                        padding: "var(--space-3) var(--space-4)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "var(--space-2)",
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                        {isExpanded ? (
                          <ChevronDown size={15} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={15} aria-hidden="true" />
                        )}
                        <span style={{ fontWeight: 600, color: row.isCurrent ? "var(--gold-bright)" : "var(--text-high)" }}>
                          {row.title}
                        </span>
                        {row.isCurrent && <span className="badge badge-gold">{t.dasha.activeNow}</span>}
                        {age && (
                          <span style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>{age}</span>
                        )}
                      </span>
                      <span style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                        {num(row.start.slice(0, 10))} → {num(row.end.slice(0, 10))}
                        {row.durationYears ? ` (${num(row.durationYears.toFixed(1))} ${t.dasha.years})` : ""}
                      </span>
                    </button>

                    {isExpanded && row.subs && (
                      <div
                        style={{
                          padding: "0 var(--space-4) var(--space-3) var(--space-6)",
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 170px), 1fr))",
                          gap: "var(--space-2)",
                        }}
                      >
                        {row.subs.map((sub, subIdx) => (
                          <div
                            key={`${sub.title}-${sub.start}-${subIdx}`}
                            style={{
                              background: sub.isCurrent ? "var(--gold-dim)" : "var(--bg-input)",
                              padding: "var(--space-2) var(--space-3)",
                              borderRadius: "var(--radius-sm)",
                              border: sub.isCurrent
                                ? "1px solid var(--gold-border)"
                                : "1px solid var(--border-subtle)",
                            }}
                          >
                            <div style={{ fontWeight: 600, fontSize: "var(--type-label)", color: "var(--cyan-vivid)" }}>
                              {sub.title}
                            </div>
                            <div style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                              {num(sub.start.slice(0, 10))} → {num(sub.end.slice(0, 10))}
                            </div>
                            {sub.isCurrent && (
                              <span className="badge badge-gold" style={{ marginTop: "4px" }}>
                                {t.dasha.activeNow}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
