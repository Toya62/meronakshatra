"use client";

import React, { useEffect, useState } from "react";
import { BirthDataInput, ChartData, SadeSatiScanReport, TransitReport } from "@/lib/types";
import { fetchSadeSatiScan, fetchTransits } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { DashaView } from "@/components/DashaView";
import { TransitsView } from "@/components/TransitsView";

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
  const isNe = lang === "ne";
  const [report, setReport] = useState<TransitReport | null>(null);
  const [scan, setScan] = useState<SadeSatiScanReport | null>(null);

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
    { id: "dasha", label: isNe ? "दशा प्रणाली" : "Dasha" },
    { id: "transits", label: isNe ? "गोचर र साढेसाती" : "Gochar & Sade Sati" },
  ];

  const activeSub = tabs.some((tab) => tab.id === subTab) ? subTab : "dasha";
  const dashas = chartData?.dashas;
  const planetName = (lord: string): string =>
    isNe ? t.planets.names[lord as keyof typeof t.planets.names] || lord : lord;

  const saturn = report?.planets.find((p) => p.name === "Saturn");
  const jupiter = report?.planets.find((p) => p.name === "Jupiter");
  const today = new Date().toISOString().split("T")[0];

  const nextChanges: { label: string; date: string }[] = [];
  if (dashas?.current_pd) {
    nextChanges.push({
      label: isNe
        ? `${planetName(dashas.current_pd.lord)} प्रत्यन्तर सकिन्छ`
        : `${dashas.current_pd.lord} Pratyantardasha ends`,
      date: dashas.current_pd.end.slice(0, 10),
    });
  }
  if (dashas?.current_ad) {
    nextChanges.push({
      label: isNe
        ? `${planetName(dashas.current_ad.lord)} अन्तर सकिन्छ`
        : `${dashas.current_ad.lord} Antardasha ends`,
      date: dashas.current_ad.end.slice(0, 10),
    });
  }
  const nextSadeSati = scan?.sade_sati_periods.find((p) => p.end >= today);
  if (nextSadeSati) {
    const running = nextSadeSati.start <= today;
    nextChanges.push({
      label: running
        ? isNe
          ? `साढेसाती ${nextSadeSati.phase} सकिन्छ`
          : `Sade Sati ${nextSadeSati.phase} ends`
        : isNe
          ? `साढेसाती ${nextSadeSati.phase} सुरु हुन्छ`
          : `Sade Sati ${nextSadeSati.phase} starts`,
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
  const nextChange = nextChanges
    .filter((c) => c.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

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
        ? report.sade_sati.phase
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
      value: `${nextChange.label} · ${num(nextChange.date)}`,
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {stripItems.length > 0 && (
        <div
          className="card"
          style={{
            padding: "var(--space-4) var(--space-5)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "var(--space-4)",
          }}
        >
          {stripItems.map((item) => (
            <div key={item.label}>
              <div
                style={{
                  fontSize: "var(--type-micro)",
                  color: "var(--text-mid)",
                  letterSpacing: isNe ? undefined : "0.06em",
                  textTransform: isNe ? undefined : "uppercase",
                }}
              >
                {item.label}
              </div>
              <div
                style={{
                  fontSize: "var(--type-body)",
                  fontWeight: 600,
                  color: "var(--text-high)",
                  marginTop: "2px",
                }}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <WorkspaceTabs
          tabs={tabs}
          activeTab={activeSub}
          onChange={onSubTabChange}
          ariaLabel={isNe ? "दशा र गोचर" : "Dasha and Gochar"}
        />
      </div>

      {activeSub === "dasha" && (
        <DashaView
          dashas={chartData?.dashas}
          birth={birthData}
          chart={chartData}
          onNavigateToChart={onNavigateToKundali}
        />
      )}

      {activeSub === "transits" && (
        <TransitsView
          birth={birthData}
          onNavigateToChart={onNavigateToKundali}
          initialReport={report}
          initialScan={scan}
        />
      )}
    </div>
  );
};
