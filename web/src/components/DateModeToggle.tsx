"use client";

import React from "react";
import { CalendarDays } from "lucide-react";
import { useDateMode } from "@/context/DateModeContext";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Compact header switch between Gregorian (AD) and Bikram Sambat (BS) dates.
 * The choice is saved in localStorage and applies to every view that reads
 * the shared date mode (dasha, transits, panchanga, tables).
 */
export const DateModeToggle: React.FC = () => {
  const { mode, toggleMode } = useDateMode();
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const showingBs = mode === "bs";
  const nextLabel = showingBs
    ? isNe ? "ईस्वी मितिमा देखाउनुहोस्" : "Show dates in AD"
    : isNe ? "विक्रम सम्वत्मा देखाउनुहोस्" : "Show dates in Bikram Sambat";

  return (
    <button
      type="button"
      onClick={toggleMode}
      className={`native-btn date-mode-toggle${showingBs ? " is-bs" : ""}`}
      aria-label={nextLabel}
      aria-pressed={showingBs}
      title={nextLabel}
    >
      <CalendarDays size={13} aria-hidden="true" />
      <span className="date-mode-toggle-label" aria-hidden="true">
        {showingBs ? (isNe ? "वि.सं." : "BS") : isNe ? "ई.सं." : "AD"}
      </span>
    </button>
  );
};
