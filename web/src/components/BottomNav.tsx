"use client";

import React from "react";
import { Compass, Heart, LayoutGrid, MessageCircle, Sun } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { WorkspaceId } from "@/lib/workspaceRouting";

interface Props {
  /** Omit on the landing page so no workspace looks selected. */
  activeWorkspace?: WorkspaceId;
  onWorkspaceChange: (workspace: WorkspaceId) => void;
}

const PLANNER_SECTIONS: WorkspaceId[] = ["today", "calendar", "goals", "checkin"];

/**
 * Phone bottom navigation: the same five primary workspaces as the desktop
 * header. Planner sub-screens (Today, Calendar, Goals, Check-in) live in the
 * planner sub-navigation, so the bar stays at five clear destinations.
 */
export const BottomNav: React.FC<Props> = ({ activeWorkspace, onWorkspaceChange }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";

  const items: Array<{
    id: WorkspaceId;
    sections: WorkspaceId[];
    label: string;
    Icon: React.ElementType;
  }> = [
    { id: "today", sections: PLANNER_SECTIONS, label: t.planner.navPlanner, Icon: Sun },
    { id: "kundali", sections: ["kundali"], label: isNe ? "कुण्डली" : "Kundali", Icon: LayoutGrid },
    { id: "timing", sections: ["timing"], label: isNe ? "दशा" : "Timing", Icon: Compass },
    { id: "milan", sections: ["milan"], label: isNe ? "मिलान" : "Match", Icon: Heart },
    { id: "consult", sections: ["consult"], label: isNe ? "परामर्श" : "Consult", Icon: MessageCircle },
  ];

  return (
    <nav
      className="mobile-bottom-nav"
      aria-label={isNe ? "तल्लो नेभिगेसन" : "Mobile bottom navigation"}
    >
      {items.map(({ id, sections, label, Icon }) => {
        const isActive = activeWorkspace ? sections.includes(activeWorkspace) : false;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onWorkspaceChange(id)}
            aria-current={isActive ? "page" : undefined}
            className={`mobile-bottom-nav-btn${isActive ? " active" : ""}`}
          >
            <Icon size={21} strokeWidth={isActive ? 2.1 : 1.75} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
