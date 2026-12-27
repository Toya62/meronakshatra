"use client";

import React, { useEffect, useState } from "react";
import { MoreHorizontal, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  PlannerIcon,
  CalendarMonthIcon,
  GoalsIcon,
  CheckinIcon,
  KundaliIcon,
  DashaIcon,
  MatchingIcon,
  ConsultationIcon,
} from "@/components/VedicIcons";
import type { WorkspaceId } from "@/lib/workspaceRouting";

interface Props {
  activeWorkspace: WorkspaceId;
  onWorkspaceChange: (workspace: WorkspaceId) => void;
}

const SECONDARY: { id: WorkspaceId; labelEn: string; labelNe: string; Icon: React.ElementType }[] = [
  { id: "kundali", labelEn: "Kundali", labelNe: "कुण्डली", Icon: KundaliIcon },
  { id: "timing", labelEn: "Timing", labelNe: "दशा र गोचर", Icon: DashaIcon },
  { id: "milan", labelEn: "Match", labelNe: "मिलान", Icon: MatchingIcon },
  { id: "consult", labelEn: "Consult", labelNe: "परामर्श", Icon: ConsultationIcon },
];

export const BottomNav: React.FC<Props> = ({ activeWorkspace, onWorkspaceChange }) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const items: { id: WorkspaceId; label: string; Icon: React.ElementType }[] = [
    { id: "today", label: t.planner.navPlanner, Icon: PlannerIcon },
    { id: "calendar", label: t.planner.navCalendar, Icon: CalendarMonthIcon },
    { id: "goals", label: t.planner.navGoals, Icon: GoalsIcon },
    { id: "checkin", label: t.planner.navCheckin, Icon: CheckinIcon },
  ];

  const inSecondary = SECONDARY.some((s) => s.id === activeWorkspace);

  return (
    <>
      <nav
        className="mobile-bottom-nav"
        aria-label={isNe ? "तल्लो नेभिगेसन" : "Mobile bottom navigation"}
      >
        {items.map(({ id, label, Icon }) => {
          const isActive = activeWorkspace === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onWorkspaceChange(id)}
              aria-current={isActive ? "page" : undefined}
              className={`mobile-bottom-nav-btn${isActive ? " active" : ""}`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.1 : 1.85} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={`mobile-bottom-nav-btn${inSecondary ? " active" : ""}`}
        >
          <MoreHorizontal size={20} strokeWidth={inSecondary ? 2.1 : 1.85} aria-hidden="true" />
          <span>{t.planner.navMore}</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          className="nav-more-sheet"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div
            className="nav-more-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bottom-more-title"
          >
            <div className="nav-more-head">
              <h2 id="bottom-more-title" className="nav-more-title">
                {t.planner.navMoreTitle}
              </h2>
              <button
                type="button"
                className="planner-icon-btn"
                onClick={() => setMoreOpen(false)}
                aria-label={t.planner.navClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {SECONDARY.map(({ id, labelEn, labelNe, Icon }) => {
              const active = activeWorkspace === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`nav-more-item${active ? " is-active" : ""}`}
                  onClick={() => {
                    setMoreOpen(false);
                    onWorkspaceChange(id);
                  }}
                >
                  <Icon size={20} strokeWidth={1.85} aria-hidden="true" />
                  <span>{isNe ? labelNe : labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
