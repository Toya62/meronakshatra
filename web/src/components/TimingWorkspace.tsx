"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { BirthDataInput, ChartData, SadeSatiScanReport, TransitReport } from "@/lib/types";
import { fetchSadeSatiScan, fetchTransits } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { useDateMode } from "@/context/DateModeContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { DashaView, type DashaViewHandle } from "@/components/DashaView";
import { TransitsView } from "@/components/TransitsView";
import { CalculationNote } from "@/components/CalculationNote";
import { formatSadeSatiPhase } from "@/lib/i18n/formatters";
import { canonicalPlanetName } from "@/lib/dashaTree";

interface Props {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  birthData: BirthDataInput;
  chartData: ChartData | null;
  onNavigateToKundali: () => void;
}

export const TimingWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  chartData,
  onNavigateToKundali,
}) => {
  const { t, lang, num } = useLanguage();
  const { fmtDate } = useDateMode();
  const isNe = lang === "ne";
  const [report, setReport] = useState<TransitReport | null>(null);
  const [scan, setScan] = useState<SadeSatiScanReport | null>(null);
  const [dashaSystem, setDashaSystem] = useState<"vimshottari" | "yogini" | "tribhagi">("vimshottari");
  const [transitDate, setTransitDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [currentPathLabel, setCurrentPathLabel] = useState<string | null>(null);
  const [stickyBarHeight, setStickyBarHeight] = useState(0);
  const dashaRef = useRef<DashaViewHandle>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);

  const activeSub = ["dasha", "transits"].includes(subTab) ? subTab : "dasha";
  const showStickyBar = activeSub === "dasha" && Boolean(currentPathLabel);

  // Keep the sticky sub-tabs directly below the sticky current-path bar.
  useEffect(() => {
    const el = stickyBarRef.current;
    if (!el || !showStickyBar) {
      setStickyBarHeight(0);
      return;
    }
    const measure = () => setStickyBarHeight(Math.round(el.getBoundingClientRect().height));
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [showStickyBar, currentPathLabel]);

  useEffect(() => {
    let active = true;
    setReport(null);
    setScan(null);
    fetchTransits(birthData)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {
        if (active) setReport(null);
      });
    fetchSadeSatiScan(birthData)
      .then((res) => {
        if (active) setScan(res);
      })
      .catch(() => {
        if (active) setScan(null);
      });
    return () => {
      active = false;
    };
  }, [birthData]);

  const tabs: WorkspaceTabItem[] = [
    { id: "dasha", label: isNe ? "दशा" : "Timing" },
    { id: "transits", label: isNe ? "गोचर र साढेसाती" : "Gochar & Sade Sati" },
  ];

  const dashas = chartData?.dashas;
  const planetName = (lord: string): string => {
    const key = canonicalPlanetName(lord);
    return isNe ? t.planets.names[key as keyof typeof t.planets.names] || key : key;
  };

  const signName = (s: string): string =>
    isNe ? t.zodiac.signs[s as keyof typeof t.zodiac.signs] || s : s;

  const dashaLordLinks = (() => {
    if (!dashas?.current_md) return [];
    const lords = [
      { role: isNe ? "महादशा" : "Mahadasha", lord: canonicalPlanetName(dashas.current_md.lord) },
      ...(dashas.current_ad
        ? [{ role: isNe ? "अन्तरदशा" : "Antardasha", lord: canonicalPlanetName(dashas.current_ad.lord) }]
        : []),
    ];
    const natalAll = chartData ? [...chartData.planets, chartData.rahu, chartData.ketu].filter(Boolean) : [];
    return lords.map((item) => {
      const natal = natalAll.find((p) => canonicalPlanetName(p.name) === item.lord);
      const transit = report?.planets.find((p) => canonicalPlanetName(p.name) === item.lord);
      return { ...item, natal, transit };
    });
  })();

  const saturn = report?.planets.find((p) => p.name === "Saturn");
  const jupiter = report?.planets.find((p) => p.name === "Jupiter");
  const today = new Date().toISOString().split("T")[0];

  const nextChanges: { label: string; date: string }[] = [];
  if (dashas?.current_pd) {
    nextChanges.push({
      label: isNe
        ? `${planetName(dashas.current_pd.lord)} प्रत्यन्तर सकिन्छ`
        : `${planetName(dashas.current_pd.lord)} Pratyantardasha ends`,
      date: dashas.current_pd.end.slice(0, 10),
    });
  }
  if (dashas?.current_ad) {
    nextChanges.push({
      label: isNe
        ? `${planetName(dashas.current_ad.lord)} अन्तर सकिन्छ`
        : `${planetName(dashas.current_ad.lord)} Antardasha ends`,
      date: dashas.current_ad.end.slice(0, 10),
    });
  }
  const sadePhaseLabels = {
    rising: t.transits.phaseRising,
    peak: t.transits.phasePeak,
    setting: t.transits.phaseSetting,
  };
  const nextSadeSati = scan?.sade_sati_periods.find((p) => p.end >= today);
  if (nextSadeSati) {
    const running = nextSadeSati.start <= today;
    const phase = formatSadeSatiPhase(nextSadeSati.phase, sadePhaseLabels);
    nextChanges.push({
      label: running
        ? isNe
          ? `साढेसाती (${phase}) सकिन्छ`
          : `Sade Sati ${phase} ends`
        : isNe
          ? `साढेसाती (${phase}) सुरु हुन्छ`
          : `Sade Sati ${phase} starts`,
      date: running ? nextSadeSati.end : nextSadeSati.start,
    });
  }
  const nextDouble = scan?.double_transit_windows.find((w) => w.end >= today);
  if (nextDouble && nextDouble.start > today) {
    nextChanges.push({
      label: isNe ? "दोहोरो गोचर सुरु हुन्छ" : "Double transit starts",
      date: nextDouble.start,
    });
  }
  const upcomingChanges = nextChanges
    .filter((c) => c.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextChange = upcomingChanges[0];

  const stripItems: { label: string; value: string }[] = [];
  if (dashas?.current_md && dashas?.current_ad) {
    stripItems.push({
      label: isNe ? "हालको दशा" : "Current dasha",
      value: `${planetName(dashas.current_md.lord)} / ${planetName(dashas.current_ad.lord)}${
        dashas.current_pd ? ` / ${planetName(dashas.current_pd.lord)}` : ""
      }${dashas.current_sd ? ` / ${planetName(dashas.current_sd.lord)}` : ""}`,
    });
  }
  if (report) {
    stripItems.push({
      label: isNe ? "साढेसाती" : "Sade Sati",
      value: report.sade_sati.is_active
        ? formatSadeSatiPhase(report.sade_sati.phase, sadePhaseLabels)
        : isNe
          ? "चलिरहेको छैन"
          : "Not running",
    });
  }
  if (saturn && jupiter) {
    stripItems.push({
      label: isNe ? "चन्द्रमाबाट शनि / गुरु" : "Saturn / Jupiter from Moon",
      value: isNe
        ? `भाव ${num(saturn.house_from_moon)} / भाव ${num(jupiter.house_from_moon)}`
        : `House ${saturn.house_from_moon} / House ${jupiter.house_from_moon}`,
    });
  }
  if (nextChange) {
    stripItems.push({
      label: isNe ? "अर्को परिवर्तन" : "Next change",
      value: `${nextChange.label} · ${fmtDate(nextChange.date)}`,
    });
  }

  return (
    <div
      className="timing-stack"
      style={{ "--timing-bar-h": `${showStickyBar ? stickyBarHeight : 0}px` } as React.CSSProperties}
    >
      <WorkspaceHeader workspace="timing" subTab={activeSub} compact={Boolean(chartData)} />
      {stripItems.length > 0 && (
        <details className="card timing-summary" open>
          <summary>{t.dasha.timingSummary}</summary>
          <div className="timing-summary-grid">
            {stripItems.map((item) => (
              <div key={item.label}>
                <div className="timing-summary-label">{item.label}</div>
                <div className="timing-summary-value">{item.value}</div>
              </div>
            ))}
            {upcomingChanges.length > 1 && (
              <div className="timing-upcoming">
                <div className="timing-summary-label">{t.transits.upcomingChanges}</div>
                <ul>
                  {upcomingChanges.map((change) => (
                    <li key={`${change.label}-${change.date}`}>
                      {change.label} · <span className="timing-mono">{fmtDate(change.date)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}

      {showStickyBar && (
        <div
          className="dasha-sticky-now"
          ref={stickyBarRef}
          role="region"
          aria-label={isNe ? "हालको दशा मार्ग" : "Current dasha path"}
        >
          <span className="dasha-sticky-path">
            <strong>{t.dasha.currentPath}:</strong> <span>{currentPathLabel}</span>
          </span>
          <button
            type="button"
            className="native-btn native-btn-accent dasha-sticky-jump"
            onClick={() => dashaRef.current?.jumpToNow()}
          >
            <ArrowDown size={13} aria-hidden="true" />
            <span>{isNe ? "अहिलेमा जानुहोस्" : "Jump to now"}</span>
          </button>
        </div>
      )}

      <div className="timing-tabs-wrap workspace-tabs-shell">
        <WorkspaceTabs
          tabs={tabs}
          activeTab={activeSub}
          onChange={onSubTabChange}
          ariaLabel={isNe ? "दशा र गोचर" : "Dasha and Gochar"}
        />
      </div>

      {dashaLordLinks.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-sm)",
            fontSize: "var(--type-micro)",
          }}
          aria-label={isNe ? "दशा र गोचर सम्बन्ध" : "Dasha to Gochar link"}
        >
          <span style={{ fontWeight: 600, color: "var(--text-mid)" }}>
            {isNe ? "दशा स्वामी गोचरमा:" : "Dasha lords in Gochar:"}
          </span>
          {dashaLordLinks.map((item) => (
            <button
              key={`${item.role}-${item.lord}`}
              type="button"
              onClick={() => onSubTabChange("transits")}
              className="chip"
              style={{ fontSize: "11px", padding: "3px 9px", height: "auto" }}
              title={isNe ? "गोचर ट्याबमा हेर्नुहोस्" : "Inspect in Gochar tab"}
            >
              <strong>{item.role}: {planetName(item.lord)}</strong>
              {item.natal && (
                <span style={{ color: "var(--text-mid)" }}>
                  {" "}({isNe ? `जन्म H${num(item.natal.house)}` : `Natal H${item.natal.house}`})
                </span>
              )}
              {item.transit && (
                <span style={{ color: "var(--gold-vivid)" }}>
                  {" "}→ {signName(item.transit.sign)} ({isNe ? `चन्द्र H${num(item.transit.house_from_moon)}` : `Moon H${item.transit.house_from_moon}`})
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <div className="timing-hidden-panel" hidden={activeSub !== "dasha"}>
        <DashaView
          ref={dashaRef}
          dashas={chartData?.dashas}
          birth={birthData}
          chart={chartData}
          onNavigateToChart={onNavigateToKundali}
          system={dashaSystem}
          onSystemChange={setDashaSystem}
          onCurrentPathChange={setCurrentPathLabel}
        />
      </div>

      <div className="timing-hidden-panel" hidden={activeSub !== "transits"}>
        <TransitsView
          birth={birthData}
          onNavigateToChart={onNavigateToKundali}
          initialReport={report}
          initialScan={scan}
          transitDate={transitDate}
          onTransitDateChange={setTransitDate}
          active={activeSub === "transits"}
        />
      </div>

      <CalculationNote birth={birthData} />
    </div>
  );
};

