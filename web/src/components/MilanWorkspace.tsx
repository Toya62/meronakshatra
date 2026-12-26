"use client";

import React from "react";
import { BirthDataInput } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { CompatibilityView } from "@/components/CompatibilityView";
import { DoshasView } from "@/components/DoshasView";
import { KalsarpView } from "@/components/KalsarpView";
import { ChartRequiredState } from "@/components/EmptyState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

interface Props {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  birthData: BirthDataInput;
  hasChart: boolean;
  onCreateChart?: () => void;
}

export const MilanWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  hasChart,
  onCreateChart,
}) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";

  const tabs: WorkspaceTabItem[] = [
    { id: "compatibility", label: isNe ? "कुण्डली मिलान (अष्टकूट)" : "Kundali Milan (Ashtakoota)" },
    { id: "doshas", label: isNe ? "दोष विश्लेषण केन्द्र" : "Dosha Center" },
    { id: "kalsarp", label: isNe ? "कालसर्प योग" : "Kalsarpa Analysis" },
  ];

  const activeSub = tabs.some((t) => t.id === subTab) ? subTab : "compatibility";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <WorkspaceHeader workspace="milan" subTab={activeSub} compact={hasChart} />
      <div className="workspace-tabs-shell">
        <WorkspaceTabs
          tabs={tabs}
          activeTab={activeSub}
          onChange={onSubTabChange}
          ariaLabel={isNe ? "मिलान र दोष" : "Match and Doshas"}
        />
      </div>

      {activeSub === "compatibility" && <CompatibilityView defaultBride={birthData} />}

      {activeSub === "doshas" && (
        hasChart ? (
          <DoshasView
            birth={birthData}
            onOpenKalsarp={() => onSubTabChange("kalsarp")}
          />
        ) : (
          <ChartRequiredState onCreateChart={onCreateChart} />
        )
      )}

      {activeSub === "kalsarp" && (
        hasChart ? (
          <KalsarpView birth={birthData} />
        ) : (
          <ChartRequiredState onCreateChart={onCreateChart} />
        )
      )}
    </div>
  );
};
