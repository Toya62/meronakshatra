"use client";

import React from "react";
import { Clock3, Moon, ScrollText, Sun } from "lucide-react";
import { BirthDataInput } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { CalendarView } from "@/components/CalendarView";
import { PanchangaView } from "@/components/PanchangaView";
import { MuhurthaView } from "@/components/MuhurthaView";
import { RashiFalView } from "@/components/RashiFalView";
import { ChartRequiredState } from "@/components/EmptyState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { PlannerToday } from "@/components/PlannerToday";
import { PlannerPreview } from "@/components/PlannerPreview";
import { isValidIanaTimeZone } from "@/lib/birthValidation";

interface Props {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  birthData: BirthDataInput;
  hasChart: boolean;
  onCreateChart?: () => void;
  onAsk?: (question: string, context: string) => void;
  onNavigateTiming?: () => void;
}

/**
 * The Today workspace. Its main screen is the daily planner; the Nepali Patro,
 * Panchanga, Muhurta and Rashi Fal tools sit one level down, so the planner
 * sub-navigation is not repeated inside the page.
 */
export const TodayWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  hasChart,
  onCreateChart,
  onAsk,
  onNavigateTiming,
}) => {
  const { lang, t } = useLanguage();
  const isNe = lang === "ne";

  const tabs: WorkspaceTabItem[] = [
    { id: "patro", label: isNe ? "नेपाली पात्रो" : "Nepali Patro" },
    { id: "panchanga", label: isNe ? "दैनिक पञ्चाङ्ग" : "Daily Panchanga" },
    { id: "muhurtha", label: isNe ? "मुहूर्त र होरा" : "Muhurta & Hora" },
    { id: "rashi-fal", label: isNe ? "दैनिक राशिफल" : "Rashi Fal" },
  ];

  const activeSub = tabs.some((tab) => tab.id === subTab) ? subTab : "planner";

  // Only pass location props when a real chart with a resolved place is
  // active. Without one, Panchanga, Patro and Muhurta ask for a location
  // instead of silently using a default city.
  const hasActivePlace = Boolean(
    hasChart &&
      birthData.place_name &&
      birthData.timezone &&
      isValidIanaTimeZone(birthData.timezone) &&
      (birthData.latitude !== 0 || birthData.longitude !== 0),
  );
  const placeLat = hasActivePlace ? birthData.latitude : undefined;
  const placeLon = hasActivePlace ? birthData.longitude : undefined;
  const placeTz = hasActivePlace ? birthData.timezone : undefined;
  const placeName = hasActivePlace ? birthData.place_name : undefined;

  const tabsBar = (
    <div className="workspace-tabs-bar workspace-tabs-shell">
      <WorkspaceTabs
        tabs={tabs}
        activeTab={activeSub}
        onChange={onSubTabChange}
        ariaLabel={isNe ? "दैनिक साधनहरू" : "Daily tools"}
      />
    </div>
  );

  // The daily plan is the main Today screen: the day score, windows and
  // transits when a chart exists, or one labelled sample preview before that.
  if (activeSub === "planner") {
    if (hasChart && onAsk && onNavigateTiming) {
      const dailyTools: Array<{ id: string; label: string; Icon: React.ElementType }> = [
        { id: "patro", label: isNe ? "नेपाली पात्रो" : "Nepali Patro", Icon: ScrollText },
        { id: "panchanga", label: isNe ? "दैनिक पञ्चाङ्ग" : "Daily Panchanga", Icon: Sun },
        { id: "muhurtha", label: isNe ? "मुहूर्त र होरा" : "Muhurta & Hora", Icon: Clock3 },
        { id: "rashi-fal", label: isNe ? "दैनिक राशिफल" : "Rashi Fal", Icon: Moon },
      ];
      return (
        <>
          <PlannerToday
            birthData={birthData}
            hasChart={hasChart}
            onAsk={onAsk}
            onNavigateTiming={onNavigateTiming}
          />
          <section className="planner-tools" aria-label={t.planner.dailyToolsTitle}>
            <h2 className="planner-tools-title">{t.planner.dailyToolsTitle}</h2>
            <div className="planner-tools-list">
              {dailyTools.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className="planner-tool-link"
                  onClick={() => onSubTabChange(id)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      );
    }
    return <PlannerPreview kind="today" onCreateChart={onCreateChart} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <WorkspaceHeader workspace="today" subTab={activeSub} />
      {tabsBar}

      {activeSub === "patro" && (
        <div className="today-bento-grid">
          <CalendarView
            defaultLat={placeLat}
            defaultLon={placeLon}
            defaultTz={placeTz}
            defaultPlaceName={placeName}
          />
          <PanchangaView
            defaultLat={placeLat}
            defaultLon={placeLon}
            defaultTz={placeTz}
            defaultPlaceName={placeName}
          />
        </div>
      )}

      {activeSub === "panchanga" && (
        <PanchangaView
          defaultLat={placeLat}
          defaultLon={placeLon}
          defaultTz={placeTz}
          defaultPlaceName={placeName}
        />
      )}

      {activeSub === "muhurtha" && (
        <MuhurthaView
          defaultLat={placeLat}
          defaultLon={placeLon}
          defaultTz={placeTz}
          defaultPlaceName={placeName}
          birth={hasChart ? birthData : undefined}
        />
      )}

      {activeSub === "rashi-fal" && (
        hasChart ? (
          <RashiFalView birth={birthData} />
        ) : (
          <ChartRequiredState onCreateChart={onCreateChart} />
        )
      )}
    </div>
  );
};
