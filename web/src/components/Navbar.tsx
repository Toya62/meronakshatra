"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  Compass,
  Crown,
  Heart,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Search,
  Sun,
  User,
  X,
} from "lucide-react";
import type { WorkspaceId } from "@/lib/workspaceRouting";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { DateModeToggle } from "@/components/DateModeToggle";
import { NakshatraLogo } from "@/components/NakshatraLogo";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

// Re-export TabId from Sidebar so existing imports still work
export type { TabId } from "@/components/Sidebar";

interface Props {
  apiStatus: "connected" | "offline" | "checking";
  activeWorkspace?: WorkspaceId;
  onWorkspaceChange?: (workspace: WorkspaceId) => void;
  onGoHome?: () => void;
  onOpenCommandPalette?: () => void;
}

const PLANNER_SECTIONS: WorkspaceId[] = ["today", "calendar", "goals", "checkin"];

const PRIMARY_NAV: Array<{
  id: WorkspaceId;
  sections: WorkspaceId[];
  labelEn: string;
  labelNe: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: "today", sections: PLANNER_SECTIONS, labelEn: "Planner", labelNe: "दैनिक योजना", icon: Sun },
  { id: "kundali", sections: ["kundali"], labelEn: "Kundali", labelNe: "कुण्डली", icon: LayoutGrid },
  { id: "timing", sections: ["timing"], labelEn: "Timing", labelNe: "दशा", icon: Compass },
  { id: "milan", sections: ["milan"], labelEn: "Match", labelNe: "मिलान", icon: Heart },
  { id: "consult", sections: ["consult"], labelEn: "Consult", labelNe: "परामर्श", icon: MessageCircle },
];

export const Navbar: React.FC<Props> = ({
  apiStatus,
  activeWorkspace,
  onWorkspaceChange,
  onGoHome,
  onOpenCommandPalette,
}) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const { user, tenant, openAuthModal, openPricingModal, logout } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  // Header drops its bottom rule once the page scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  return (
    <header className={`app-header${scrolled ? " is-scrolled" : ""}`}>
      {/* Brand */}
      <button
        type="button"
        onClick={() => (onGoHome ? onGoHome() : onWorkspaceChange?.("kundali"))}
        aria-label={isNe ? "गृहपृष्ठमा जानुहोस्" : "Go to home page"}
        className="brand-lockup"
      >
        <NakshatraLogo size={34} />
        <span className="brand-lockup-copy">
          <span className="brand-wordmark">
            {tenant.tenant_id !== "default" ? tenant.display_name.toUpperCase() : "MERO NAKSHATRA"}
          </span>
          <span className="navbar-tagline">{t.common.tagline}</span>
        </span>
        {tenant.tenant_id !== "default" && (
          <span className="badge badge-gold tenant-badge">{tenant.tenant_id}</span>
        )}
      </button>

      {/* Workspace navigation: five primary workspaces, one active item */}
      {onWorkspaceChange && (
        <nav aria-label={isNe ? "मुख्य कार्यक्षेत्रहरू" : "Primary workspaces"} className="navbar-primary-nav">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = Boolean(activeWorkspace && item.sections.includes(activeWorkspace));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={`navbar-nav-item${active ? " active" : ""}`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{isNe ? item.labelNe : item.labelEn}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Utility controls */}
      <div className="header-actions">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="cmdk-trigger"
            aria-label={isNe ? "छिटो जानुहोस् (Ctrl+K)" : "Quick jump (Ctrl+K)"}
            aria-keyshortcuts="Meta+K Control+K"
            title={isNe ? "पृष्ठ वा ट्याबमा छिटो जानुहोस्" : "Jump to any page or tab"}
          >
            <Search size={15} aria-hidden="true" />
            <span className="cmdk-trigger-label">{isNe ? "खोज्नुहोस्" : "Jump to"}</span>
            <kbd className="cmdk-trigger-kbd">Ctrl K</kbd>
          </button>
        )}
        <DateModeToggle />
        <LanguageToggle />
        <ThemeToggle />
        <span className="header-divider" aria-hidden="true" />
        {user ? (
          <>
            <button
              type="button"
              onClick={openPricingModal}
              className="native-btn header-btn header-pro-slot"
              aria-label={user.tier === "pro" ? (isNe ? "प्रो योजना" : "Pro plan") : isNe ? "प्रो लिनुहोस्" : "Go Pro"}
              title={isNe ? "सदस्यता योजना" : "Subscription plan"}
            >
              <Crown size={14} aria-hidden="true" />
              <span>{user.tier === "pro" ? (isNe ? "प्रो" : "Pro") : isNe ? "प्रो लिनुहोस्" : "Go Pro"}</span>
            </button>
            <span className="native-btn header-btn header-user" title={user.email} aria-label={user.email}>
              <User size={14} aria-hidden="true" />
              <span className="header-user-full">{user.name || user.email.split("@")[0]}</span>
              <span className="header-user-short">
                {(user.name || user.email.split("@")[0]).split(/\s+/)[0]}
              </span>
            </span>
            <button
              type="button"
              onClick={logout}
              className="native-btn header-icon-btn"
              aria-label={isNe ? "साइन आउट" : "Sign out"}
              title={isNe ? "साइन आउट" : "Sign out"}
            >
              <LogOut size={15} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={openAuthModal}
              className="native-btn header-btn header-signin-btn"
              aria-label={isNe ? "साइन इन" : "Sign in"}
              title={isNe ? "साइन इन" : "Sign in"}
            >
              <LogIn size={14} aria-hidden="true" />
              <span>{isNe ? "साइन इन" : "Sign in"}</span>
            </button>
            <button
              type="button"
              onClick={openPricingModal}
              className="native-btn header-pro-btn header-pro-slot"
            >
              {isNe ? "प्रो" : "Go Pro"}
            </button>
          </>
        )}
        {apiStatus === "offline" && (
          <span
            className="api-status-dot"
            title={t.common.offline}
            aria-label={t.common.offline}
            role="img"
          >
            <Activity size={12} aria-hidden="true" />
          </span>
        )}
        {/* Phone overflow: search, date format and plan actions live here. */}
        <button
          type="button"
          className="nav-more-btn"
          onClick={() => setMoreOpen(true)}
          aria-label={isNe ? "मेनु खोल्नुहोस्" : "Open menu"}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
        >
          <MoreHorizontal size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Portaled to the body so the sheet sits above the bottom tab bar. */}
      {moreOpen && typeof document !== "undefined" && createPortal(
        <div
          className="nav-more-sheet"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="nav-more-panel" role="dialog" aria-modal="true" aria-labelledby="nav-more-title">
            <div className="nav-more-head">
              <h2 id="nav-more-title" className="nav-more-title">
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
            {onOpenCommandPalette && (
              <button
                type="button"
                className="nav-more-item"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenCommandPalette();
                }}
              >
                <Search size={18} aria-hidden="true" />
                <span>{t.planner.navJump}</span>
              </button>
            )}
            <div className="nav-more-row">
              <span>{t.planner.navDateMode}</span>
              <DateModeToggle />
            </div>
            <div className="nav-more-divider" />
            {user ? (
              <>
                <div className="nav-more-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <User size={16} aria-hidden="true" />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {user.email}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="nav-more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    openPricingModal();
                  }}
                >
                  <Crown size={18} aria-hidden="true" />
                  <span>{user.tier === "pro" ? (isNe ? "प्रो योजना" : "Pro plan") : isNe ? "प्रो लिनुहोस्" : "Go Pro"}</span>
                </button>
                <button
                  type="button"
                  className="nav-more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    logout();
                  }}
                >
                  <LogOut size={18} aria-hidden="true" />
                  <span>{isNe ? "साइन आउट" : "Sign out"}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="nav-more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    openAuthModal();
                  }}
                >
                  <LogIn size={18} aria-hidden="true" />
                  <span>{isNe ? "साइन इन" : "Sign in"}</span>
                </button>
                <button
                  type="button"
                  className="nav-more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    openPricingModal();
                  }}
                >
                  <Crown size={18} aria-hidden="true" />
                  <span>{isNe ? "प्रो लिनुहोस्" : "Go Pro"}</span>
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </header>
  );
};
