"use client";

import React from "react";
import { CalendarDays } from "lucide-react";
import { BirthDataInput } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { CalendarView } from "@/components/CalendarView";
import { PanchangaView } from "@/components/PanchangaView";
import { MuhurthaView } from "@/components/MuhurthaView";
import { RashiFalView } from "@/components/RashiFalView";
import { ChartRequiredState, EmptyState } from "@/components/EmptyState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { PlannerToday } from "@/components/PlannerToday";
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

export const TodayWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  hasChart,
  onCreateChart,
  onAsk,
  onNavigateTiming,
}) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";

  const tabs: WorkspaceTabItem[] = [
    { id: "planner", label: isNe ? "दैनिक योजना" : "Planner" },
    { id: "patro", label: isNe ? "नेपाली पात्रो" : "Nepali Patro" },
    { id: "panchanga", label: isNe ? "दैनिक पञ्चाङ्ग" : "Daily Panchanga" },
    { id: "muhurtha", label: isNe ? "मुहूर्त र होरा" : "Muhurta & Hora" },
    { id: "rashi-fal", label: isNe ? "दैनिक राशिफल" : "Rashi Fal" },
  ];

  const activeSub = tabs.some((t) => t.id === subTab) ? subTab : "planner";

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
        ariaLabel={isNe ? "योजना र पात्रो" : "Planner and Patro"}
      />
    </div>
  );

  // The Planner tab is a full screen with its own date header and layout.
  // It never stacks a hero, a birth form and a sample chart above the day.
  if (activeSub === "planner") {
    return (
      <div className="planner-page">
        {tabsBar}
        {hasChart ? (
          onAsk && onNavigateTiming ? (
            <PlannerToday
              birthData={birthData}
              hasChart={hasChart}
              onAsk={onAsk}
              onNavigateTiming={onNavigateTiming}
            />
          ) : null
        ) : onCreateChart ? (
          <div className="chart-required-state">
            <EmptyState
              icon={CalendarDays}
              title={isNe ? "आजको योजना हेर्न कुण्डली बनाउनुहोस्" : "Cast your chart to open your planner"}
              description={
                isNe
                  ? "जन्म मिति, समय र स्थान एक पटक भर्नुहोस्। त्यसपछि आजको अंक, राम्रो समय र गोचर यहीँ देखिन्छ।"
                  : "Enter your birth date, time and place once. Your day score, best windows and transits then appear here."
              }
              actionLabel={isNe ? "कुण्डली बनाउनुहोस्" : "Cast a chart"}
              onAction={onCreateChart}
            />
          </div>
        ) : (
          <ChartRequiredState onCreateChart={onCreateChart} />
        )}
      </div>
    );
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
