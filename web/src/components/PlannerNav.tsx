"use client";

import React from "react";
import { CalendarDays, CheckSquare, Sun, Target } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { WorkspaceId } from "@/lib/workspaceRouting";

type PlannerSection = "today" | "calendar" | "goals" | "checkin";

interface Props {
  active: PlannerSection;
  onChange: (workspace: WorkspaceId) => void;
}

/**
 * One sub-navigation for the four planner screens. It is rendered once, at
 * the top of the planner workspace, so phones do not repeat the same set of
 * links in the header, the bottom bar and a select box.
 */
export const PlannerNav: React.FC<Props> = ({ active, onChange }) => {
  const { t } = useLanguage();
  const tabs: Array<{ id: PlannerSection; label: string; Icon: React.ElementType }> = [
    { id: "today", label: t.planner.navToday, Icon: Sun },
    { id: "calendar", label: t.planner.navCalendar, Icon: CalendarDays },
    { id: "goals", label: t.planner.navGoals, Icon: Target },
    { id: "checkin", label: t.planner.navCheckin, Icon: CheckSquare },
  ];
  return (
    <nav className="planner-nav" aria-label={t.planner.navAria}>
      {tabs.map(({ id, label, Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={isActive ? "page" : undefined}
            className={`planner-nav-item${isActive ? " is-active" : ""}`}
          >
            <Icon size={16} strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
