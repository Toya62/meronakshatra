"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { adYearToBsYear, formatBsDate, isoToBs, type DateMode } from "@/lib/bsDate";

const STORAGE_KEY = "nakshatra_date_mode";
const COOKIE_MAX_AGE = 31536000;

function writeDateModeCookie(value: DateMode): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${STORAGE_KEY}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {}
}

interface DateModeContextType {
  /** "ad" shows Gregorian dates; "bs" shows Bikram Sambat dates. */
  mode: DateMode;
  setMode: (mode: DateMode) => void;
  toggleMode: () => void;
  /**
   * Format an ISO date (YYYY-MM-DD or a full timestamp) for display in the
   * active calendar mode and language. Non-ISO text is returned unchanged.
   * Dates outside the verified BS 2000-2100 range fall back to the AD date.
   */
  fmtDate: (value: string | null | undefined, fallback?: string) => string;
  /** Format a four-digit AD year in the active calendar mode. */
  fmtYear: (year: number | string) => string;
  /** True when the value can be shown as a Bikram Sambat date. */
  toBs: (value: string) => ReturnType<typeof isoToBs>;
}

const DateModeContext = createContext<DateModeContextType | undefined>(undefined);

export const DateModeProvider: React.FC<{
  children: React.ReactNode;
  /** Server-read cookie value; keeps BS users on BS from the first paint. */
  initialDateMode?: DateMode;
}> = ({ children, initialDateMode }) => {
  const { lang, num } = useLanguage();
  const [mode, setModeState] = useState<DateMode>(initialDateMode ?? "ad");

  useEffect(() => {
    try {
      if (initialDateMode) {
        if (localStorage.getItem(STORAGE_KEY) !== initialDateMode) {
          localStorage.setItem(STORAGE_KEY, initialDateMode);
        }
        writeDateModeCookie(initialDateMode);
        return;
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "ad" || saved === "bs") {
        setModeState(saved);
        writeDateModeCookie(saved);
      }
    } catch {}
  }, [initialDateMode]);

  const setMode = useCallback((next: DateMode) => {
    setModeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    writeDateModeCookie(next);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === "ad" ? "bs" : "ad");
  }, [mode, setMode]);

  const fmtDate = useCallback(
    (value: string | null | undefined, fallback = ""): string => {
      if (!value) return fallback;
      const trimmed = value.trim();
      const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
      if (!isoMatch) return trimmed;
      const iso = isoMatch[1];
      if (mode === "bs") {
        const bs = isoToBs(iso);
        if (bs) return formatBsDate(bs, lang);
      }
      return num(iso);
    },
    [mode, lang, num]
  );

  const fmtYear = useCallback(
    (year: number | string): string => {
      const text = String(year).trim();
      if (!/^\d{4}$/.test(text)) return text;
      const adYear = Number(text);
      if (mode === "bs") {
        const bsYear = adYearToBsYear(adYear);
        if (bsYear !== null) return num(String(bsYear).padStart(4, "0"));
      }
      return num(text);
    },
    [mode, num]
  );

  const toBs = useCallback((value: string) => isoToBs(value), []);

  const contextValue = useMemo(
    () => ({ mode, setMode, toggleMode, fmtDate, fmtYear, toBs }),
    [mode, setMode, toggleMode, fmtDate, fmtYear, toBs]
  );

  return <DateModeContext.Provider value={contextValue}>{children}</DateModeContext.Provider>;
};

export function useDateMode(): DateModeContextType {
  const context = useContext(DateModeContext);
  if (!context) {
    return {
      mode: "ad",
      setMode: () => {},
      toggleMode: () => {},
      fmtDate: (value, fallback = "") => {
        if (!value) return fallback;
        const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
        return match ? match[1] : value.trim();
      },
      fmtYear: (year) => String(year),
      toBs: (value) => isoToBs(value),
    };
  }
  return context;
}
