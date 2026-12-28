"use client";

import React from "react";
import { CalendarDays, Compass, Heart, LayoutGrid, Sparkles, Sun, Target, CheckSquare } from "lucide-react";
import type { WorkspaceId } from "@/lib/workspaceRouting";
import { getWorkspaceMeta, getWorkspaceTabMeta } from "@/lib/workspaceMeta";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  workspace: WorkspaceId;
  subTab: string;
  /** Slim header on phones once the workspace content is ready. */
  compact?: boolean;
}

const WORKSPACE_ICONS: Record<WorkspaceId, React.ElementType> = {
  today: Sun,
  calendar: CalendarDays,
  goals: Target,
  checkin: CheckSquare,
  kundali: LayoutGrid,
  timing: Compass,
  milan: Heart,
  consult: Sparkles,
};

/**
 * Compact page header shared by every workspace. Names the workspace and
 * explains the active tab in one clean line without decorative clutter.
 */
export const WorkspaceHeader: React.FC<Props> = ({ workspace, subTab, compact = false }) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const meta = getWorkspaceMeta(workspace);
  const tab = getWorkspaceTabMeta(workspace, subTab);
  const Icon = WORKSPACE_ICONS[workspace];

  return (
    <header className={`ws-hero${compact ? " is-compact" : ""}`}>
      <span className="ws-hero-seal" aria-hidden="true">
        <Icon size={19} strokeWidth={1.65} />
      </span>
      <div className="ws-hero-copy">
        <h1 className="ws-hero-title">{isNe ? meta.titleNe : meta.titleEn}</h1>
        <p className="ws-hero-desc">
          {tab ? (isNe ? tab.descNe : tab.descEn) : isNe ? meta.descNe : meta.descEn}
        </p>
      </div>
    </header>
  );
};
