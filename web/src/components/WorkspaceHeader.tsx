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
 * Editorial page header shared by every workspace. It names the workspace,
 * explains the active tab in one line, and keeps the section number as a
 * quiet typographic mark so inner pages read like pages of one publication.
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
        <Icon size={21} strokeWidth={1.65} />
      </span>
      <div className="ws-hero-copy">
        <p className="editorial-kicker ws-hero-kicker">
          {isNe ? `कार्यक्षेत्र ${meta.index}` : `Workspace ${meta.index}`} ·{" "}
          {isNe ? meta.nameNe : meta.nameEn}
        </p>
        <h1 className="ws-hero-title">{isNe ? meta.titleNe : meta.titleEn}</h1>
        <p className="ws-hero-desc">
          {tab ? (isNe ? tab.descNe : tab.descEn) : isNe ? meta.descNe : meta.descEn}
        </p>
      </div>
      <div className="ws-hero-side">
        <span className="ws-hero-index" aria-hidden="true">
          {meta.index}
        </span>
        {tab && (
          <span className="ws-hero-chip">{isNe ? tab.labelNe : tab.labelEn}</span>
        )}
      </div>
    </header>
  );
};
