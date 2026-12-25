"use client";

import React, { useEffect, useState } from "react";
import { Activity, Calendar, Compass, Crown, Eye, Heart, LayoutGrid, LogIn, LogOut, Search, User } from "lucide-react";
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

const TOP_NAV_ITEMS: Array<{
  id: WorkspaceId;
  labelEn: string;
  labelNe: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: "today", labelEn: "Today", labelNe: "पात्रो", icon: Calendar },
  { id: "kundali", labelEn: "Kundali", labelNe: "कुण्डली", icon: LayoutGrid },
  { id: "timing", labelEn: "Timing", labelNe: "दशा", icon: Compass },
  { id: "milan", labelEn: "Match", labelNe: "मिलान", icon: Heart },
  { id: "consult", labelEn: "Consult", labelNe: "परामर्श", icon: Eye },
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

  // Header drops its bottom rule once the page scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

      {/* Workspace navigation */}
      {onWorkspaceChange && (
        <nav aria-label={isNe ? "मुख्य कार्यक्षेत्रहरू" : "Primary workspaces"} className="navbar-primary-nav">
          {TOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeWorkspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={`navbar-nav-item${active ? " active" : ""}`}
              >
                <Icon size={14} aria-hidden="true" />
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
            <Search size={14} aria-hidden="true" />
            <span className="cmdk-trigger-label">{isNe ? "खोज्नुहोस्" : "Jump to"}</span>
            <kbd className="cmdk-trigger-kbd">⌘K</kbd>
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
              className="native-btn header-btn"
              aria-label={user.tier === "pro" ? (isNe ? "प्रो योजना" : "Pro plan") : (isNe ? "प्रो लिनुहोस्" : "Go Pro")}
              title={isNe ? "सदस्यता योजना" : "Subscription plan"}
            >
              <Crown size={13} aria-hidden="true" />
              <span>{user.tier === "pro" ? (isNe ? "प्रो" : "Pro") : (isNe ? "प्रो लिनुहोस्" : "Go Pro")}</span>
            </button>
            <span className="native-btn header-btn header-user" title={user.email}>
              <User size={13} aria-hidden="true" />
              <span>{user.name || user.email.split("@")[0]}</span>
            </span>
            <button
              type="button"
              onClick={logout}
              className="native-btn header-icon-btn"
              aria-label={isNe ? "साइन आउट" : "Sign out"}
              title={isNe ? "साइन आउट" : "Sign out"}
            >
              <LogOut size={14} aria-hidden="true" />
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
              <LogIn size={13} aria-hidden="true" />
              <span>{isNe ? "साइन इन" : "Sign in"}</span>
            </button>
            <button
              type="button"
              onClick={openPricingModal}
              className="btn-primary header-pro-btn"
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
      </div>
    </header>
  );
};
