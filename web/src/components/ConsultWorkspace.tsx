"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { WorkspaceTabs, WorkspaceTabItem } from "@/components/WorkspaceTabs";
import { ConsultationView } from "@/components/ConsultationView";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

// Markdown-heavy tabs load only when opened, not with the consultation.
function TabLoading() {
  return (
    <div
      className="skeleton"
      aria-hidden="true"
      style={{ minHeight: "40vh", width: "100%", borderRadius: "var(--radius-md)" }}
    />
  );
}

const RemediesView = dynamic(
  () => import("@/components/RemediesView").then((m) => m.RemediesView),
  { loading: () => <TabLoading /> },
);
const SapanaFalView = dynamic(
  () => import("@/components/SapanaFalView").then((m) => m.SapanaFalView),
  { loading: () => <TabLoading /> },
);

export interface PlannerAskRequest {
  question: string;
  context: string;
  nonce: number;
}

interface Props {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  birthData: BirthDataInput;
  hasChart: boolean;
  onCreateChart?: () => void;
  askRequest?: PlannerAskRequest | null;
  onAskRequestConsumed?: () => void;
}

export const ConsultWorkspace: React.FC<Props> = ({
  subTab,
  onSubTabChange,
  birthData,
  hasChart,
  onCreateChart,
  askRequest,
  onAskRequestConsumed,
}) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [pendingContext, setPendingContext] = useState<string | null>(null);
  const [askKey, setAskKey] = useState(0);

  // A planner screen (Today, Calendar day, Goal) hands over a question and
  // its computed context. Each handoff remounts the chat so the answer starts
  // from a clean thread with that context attached.
  useEffect(() => {
    if (!askRequest) return;
    setPendingQuestion(askRequest.question);
    setPendingContext(askRequest.context);
    setAskKey(askRequest.nonce);
    onAskRequestConsumed?.();
  }, [askRequest, onAskRequestConsumed]);

  const tabs: WorkspaceTabItem[] = [
    { id: "ask", label: isNe ? "AI ज्योतिष परामर्श" : "AI Consultation" },
    { id: "remedies", label: isNe ? "उपाय र लाल किताब" : "Remedies & Upayas" },
    { id: "sapana-fal", label: isNe ? "सपना फल" : "Sapana Fal" },
  ];

  const activeSub = tabs.some((t) => t.id === subTab) ? subTab : "ask";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <WorkspaceHeader workspace="consult" subTab={activeSub} compact={hasChart} />
      <div className="workspace-tabs-shell">
        <WorkspaceTabs
          tabs={tabs}
          activeTab={activeSub}
          onChange={onSubTabChange}
          ariaLabel={isNe ? "परामर्श र उपाय" : "Consult and Upaya"}
        />
      </div>

      {activeSub === "ask" && (
        <ConsultationView
          key={`${getBirthKey(hasChart ? birthData : undefined)}:${askKey}`}
          birth={hasChart ? birthData : undefined}
          initialQuestion={pendingQuestion}
          initialPlannerContext={pendingContext}
          onInitialQuestionConsumed={() => setPendingQuestion(null)}
        />
      )}

      {activeSub === "remedies" && (
        <RemediesView
          birth={hasChart ? birthData : undefined}
          onCreateChart={onCreateChart}
          onConsultClick={(prompt) => {
            setPendingQuestion(prompt);
            setPendingContext(null);
            setAskKey((k) => k + 1);
            onSubTabChange("ask");
          }}
        />
      )}

      {activeSub === "sapana-fal" && <SapanaFalView />}
    </div>
  );
};
