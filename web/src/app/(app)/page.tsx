"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Calendar, Clock, MapPin, Sparkles, X } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { LagnaBoundaryBanner } from "@/components/LagnaBoundaryBanner";
import { BirthForm } from "@/components/BirthForm";
import { LandingHome } from "@/components/LandingHome";
import { BottomNav } from "@/components/BottomNav";
import { BirthDataInput } from "@/lib/types";
import { SAMPLE_BIRTH_DATA } from "@/lib/sampleBirth";
import { checkApiHealth } from "@/lib/api";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { PlannerNav } from "@/components/PlannerNav";
import { PlannerPreview } from "@/components/PlannerPreview";
import { useChart } from "@/context/ChartContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { BookOpen } from "lucide-react";
import {
  WorkspaceId,
  WorkspaceRoute,
  WORKSPACE_DEFAULT_SUBTAB,
  resolveHashToWorkspace,
  routeToHash,
} from "@/lib/workspaceRouting";

const VARGAS = [
  "D1", "D2", "D3", "D4", "D7", "D9", "D10",
  "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60",
];

// Workspaces, the print view and the quick-jump palette are split out of the
// landing bundle and fetched only when the reader opens them.
function WorkspaceLoading() {
  return (
    <div
      className="skeleton workspace-loading-skeleton"
      aria-hidden="true"
      style={{ minHeight: "50vh", width: "100%", borderRadius: "var(--radius-md)" }}
    />
  );
}

const TodayWorkspace = dynamic(
  () => import("@/components/TodayWorkspace").then((m) => m.TodayWorkspace),
  { loading: () => <WorkspaceLoading /> },
);
const KundaliWorkspace = dynamic(
  () => import("@/components/KundaliWorkspace").then((m) => m.KundaliWorkspace),
  { loading: () => <WorkspaceLoading /> },
);
const TimingWorkspace = dynamic(
  () => import("@/components/TimingWorkspace").then((m) => m.TimingWorkspace),
  { loading: () => <WorkspaceLoading /> },
);
const MilanWorkspace = dynamic(
  () => import("@/components/MilanWorkspace").then((m) => m.MilanWorkspace),
  { loading: () => <WorkspaceLoading /> },
);
const ConsultWorkspace = dynamic(
  () => import("@/components/ConsultWorkspace").then((m) => m.ConsultWorkspace),
  { loading: () => <WorkspaceLoading /> },
);
const PlannerCalendar = dynamic(
  () => import("@/components/PlannerCalendar").then((m) => m.PlannerCalendar),
  { loading: () => <WorkspaceLoading /> },
);
const PlannerGoals = dynamic(
  () => import("@/components/PlannerGoals").then((m) => m.PlannerGoals),
  { loading: () => <WorkspaceLoading /> },
);
const PlannerCheckin = dynamic(
  () => import("@/components/PlannerCheckin").then((m) => m.PlannerCheckin),
  { loading: () => <WorkspaceLoading /> },
);
const CheenaPrintView = dynamic(
  () => import("@/components/CheenaPrintView").then((m) => m.CheenaPrintView),
  { loading: () => null },
);
const CommandPalette = dynamic(
  () => import("@/components/CommandPalette").then((m) => m.CommandPalette),
  { loading: () => null },
);

export default function Home() {
  const { lang, num } = useLanguage();
  const { user, refreshAuth } = useAuth();
  const isNe = lang === "ne";
  const [route, setRoute] = useState<WorkspaceRoute>({
    workspace: "kundali",
    subTab: "overview",
  });
  const [apiStatus, setApiStatus] = useState<"connected" | "offline" | "checking">("checking");
  const [selectedVarga, setSelectedVarga] = useState("D1");
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const legalDialogRef = useDialogFocus<HTMLDivElement>(legalModalOpen, () =>
    setLegalModalOpen(false),
  );
  const [showBirthEditor, setShowBirthEditor] = useState(false);
  // A press that starts inside the sheet and ends on the backdrop (for
  // example while selecting text or a date with the mouse) fires a click
  // whose target is the backdrop. Close only when the press both started
  // and ended on the backdrop itself.
  const backdropDownRef = useRef(false);
  const backdropUpRef = useRef(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [billingNotice, setBillingNotice] = useState<"success" | "cancelled" | null>(null);
  // One-shot handoff from a planner screen to the AI consultation: the
  // question and the computed planner context travel together.
  const [askRequest, setAskRequest] = useState<{
    question: string;
    context: string;
    nonce: number;
  } | null>(null);

  // Ctrl/⌘+K opens the quick-jump palette from anywhere on the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // After checkout, the billing provider returns with ?upgraded=1. Ask the
  // server for fresh account state and keep checking while the webhook lands.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const upgraded = params.get("upgraded");
    const cancelled = params.get("upgrade_cancelled");
    if (!upgraded && !cancelled) return;
    if (upgraded) {
      setBillingNotice("success");
      void refreshAuth();
    } else {
      setBillingNotice("cancelled");
    }
    params.delete("upgraded");
    params.delete("upgrade_cancelled");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  }, [refreshAuth]);

  useEffect(() => {
    if (billingNotice !== "success" || user?.tier === "pro") return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      void refreshAuth();
      if (tries >= 12) window.clearInterval(timer);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [billingNotice, user?.tier, refreshAuth]);

  // Lock the page behind the edit sheet and move focus into it, so Escape and
  // screen readers land inside the dialog instead of the page below.
  useEffect(() => {
    backdropDownRef.current = false;
    backdropUpRef.current = false;
    if (!showBirthEditor) return;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    // Also hide the root scrollbar, so the backdrop covers its gutter too.
    document.documentElement.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowBirthEditor(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      document.getElementById("birth-editor-sheet")?.focus({ preventScroll: true });
    }, 40);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [showBirthEditor]);

  const {
    birthData,
    chartData,
    setChartData,
    sampleChart,
    loadingChart,
    chartError,
    calculateChart,
  } = useChart();
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  useEffect(() => {
    checkApiHealth().then(({ status }) => {
      setApiStatus(status === "connected" ? "connected" : "offline");
    });
  }, []);

  const updateRoute = (next: WorkspaceRoute) => {
    setRoute(next);
    const hash = routeToHash(next);
    try {
      localStorage.setItem("nakshatra_active_tab", hash);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${hash}`);
      }
    } catch {}
  };

  const handleWorkspaceChange = (workspace: WorkspaceId) => {
    updateRoute({
      workspace,
      subTab: WORKSPACE_DEFAULT_SUBTAB[workspace],
    });
  };

  const handleSubTabChange = (subTab: string) => {
    updateRoute({ workspace: route.workspace, subTab });
  };

  const handlePlannerAsk = useCallback((question: string, context: string) => {
    setAskRequest({ question, context, nonce: Date.now() });
    updateRoute({ workspace: "consult", subTab: "ask" });
  }, []);

  const handleVargaChange = (v: string) => {
    setSelectedVarga(v);
    try {
      localStorage.setItem("nakshatra_selected_varga", v);
    } catch {}
  };

  const handleCalculateChart = useCallback(
    async (data: BirthDataInput) => {
      const chart = await calculateChart(data);
      if (chart) {
        setShowBirthEditor(false);
      }
    },
    [calculateChart],
  );

  useEffect(() => {
    const resolvedFromHash = resolveHashToWorkspace(window.location.hash);
    if (resolvedFromHash) {
      setRoute(resolvedFromHash);
    } else {
      try {
        const savedTab = localStorage.getItem("nakshatra_active_tab");
        const resolvedSaved = resolveHashToWorkspace(savedTab);
        if (resolvedSaved) {
          setRoute(resolvedSaved);
          window.history.replaceState(null, "", `#${routeToHash(resolvedSaved)}`);
        }
      } catch {}
    }

    const onHashChange = () => {
      const resolved = resolveHashToWorkspace(window.location.hash);
      if (resolved) {
        setRoute(resolved);
        try {
          localStorage.setItem("nakshatra_active_tab", routeToHash(resolved));
        } catch {}
      }
    };
    window.addEventListener("hashchange", onHashChange);

    try {
      const savedVarga = localStorage.getItem("nakshatra_selected_varga");
      if (savedVarga && VARGAS.includes(savedVarga)) setSelectedVarga(savedVarga);
    } catch {}

    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  const footerAyanamsa = (birthData.ayanamsa || "jhora_lahiri")
    .replace("jhora_", "JHora ")
    .replace(/_/g, " ");
  const chartDateLabel = num(
    `${birthData.year}-${String(birthData.month).padStart(2, "0")}-${String(birthData.day).padStart(2, "0")}`
  );
  const chartTimeLabel =
    birthData.birth_time_known === false
      ? isNe ? "समय अज्ञात" : "Time not set"
      : num(`${String(birthData.hour).padStart(2, "0")}:${String(birthData.minute).padStart(2, "0")}`);
  const rawHouseSystem = birthData.house_system || "WholeSign";
  const footerHouseSystem =
    rawHouseSystem === "WholeSign" || rawHouseSystem === "Whole Sign"
      ? isNe ? "पूर्ण राशि" : "Whole Sign"
      : rawHouseSystem === "Equal" || rawHouseSystem === "Equal House"
        ? isNe ? "समान भाव" : "Equal House"
        : rawHouseSystem;

  // Planner screens own the full viewport: no chart action strip or lagna
  // banner stacked above the daily content. Legacy Today sub-tabs keep them.
  const plannerSection: "today" | "calendar" | "goals" | "checkin" | null =
    route.workspace === "today"
      ? route.subTab === "planner"
        ? "today"
        : null
      : route.workspace === "calendar" || route.workspace === "goals" || route.workspace === "checkin"
        ? route.workspace
        : null;
  const hideChartChrome = plannerSection !== null;
  // The signed-out Kundali route is the home page. Nothing in the primary
  // navigation should look selected there.
  const landingVisible = route.workspace === "kundali" && !chartData;
  const navActiveWorkspace = landingVisible ? undefined : route.workspace;

  const handlePrintCheena = () => {
    if (typeof window !== "undefined") {
      setPrintNotice(
        isNe
          ? "प्रिन्ट डायलग खुल्दैछ। चिना PDF का रूपमा सुरक्षित गर्न 'Save as PDF' छान्नुहोस्। रोकिएमा यो साइटको पपअप र प्रिन्ट अनुमति दिनुहोस्।"
          : "Opening the print dialog. Choose 'Save as PDF' to export the Cheena. If it is blocked, allow popups and printing for this site."
      );
      window.setTimeout(() => setPrintNotice(null), 8000);
      window.print();
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {isNe ? "मुख्य सामग्रीमा जानुहोस्" : "Skip to main content"}
      </a>
      <Navbar
        apiStatus={apiStatus}
        activeWorkspace={navActiveWorkspace}
        onWorkspaceChange={handleWorkspaceChange}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onGoHome={() => {
          setChartData(null);
          handleWorkspaceChange("kundali");
        }}
      />

      <main id="main-content" tabIndex={-1} className="app-main fade-up">
        {/* Shown by CSS only while a returning visitor's saved chart restores. */}
        <div className="app-restore-skeleton" aria-hidden="true" />
        {plannerSection && (
          <PlannerNav active={plannerSection} onChange={handleWorkspaceChange} />
        )}
        {!hideChartChrome && !landingVisible && (
          <WorkspaceHeader
            workspace={route.workspace}
            subTab={route.subTab}
            birthData={chartData ? birthData : undefined}
            chartData={chartData}
            isEditing={showBirthEditor}
            onEditBirth={() => setShowBirthEditor((v) => !v)}
            onOpenCheena={handlePrintCheena}
            onOpenConsult={() => handleWorkspaceChange("consult")}
            onSelectChart={handleCalculateChart}
          />
        )}

        {!hideChartChrome && (
          <LagnaBoundaryBanner
            chartData={chartData}
            birthData={birthData}
            onTestBirthTime={handleCalculateChart}
            onEditBirth={() => setShowBirthEditor(true)}
          />
        )}

        {billingNotice && (
          <div
            className="card"
            role="status"
            style={{
              padding: "var(--space-3) var(--space-4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--space-3)",
              flexWrap: "wrap",
              borderColor: billingNotice === "success" ? "var(--emerald)" : "var(--border-subtle)",
              fontSize: "var(--type-small)",
              color: "var(--text-high)",
            }}
          >
            <span>
              {billingNotice === "cancelled"
                ? isNe
                  ? "चेकआउट रद्द भयो। कुनै शुल्क लागेन।"
                  : "Checkout was cancelled. No charge was made."
                : user?.tier === "pro"
                  ? isNe
                    ? "भुक्तानी प्राप्त भयो। तपाईंको Pro योजना सक्रिय छ।"
                    : "Payment received. Your Pro plan is active."
                  : isNe
                    ? "भुक्तानी प्राप्त भयो। योजना सक्रिय हुन केही सेकेन्ड लाग्न सक्छ; पृष्ठ आफैँ जाँच गर्दैछ।"
                    : "Payment received. Your Pro plan will activate in a moment; this page keeps checking."}
            </span>
            <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
              {billingNotice === "success" && user?.tier !== "pro" && (
                <button type="button" className="native-btn" onClick={() => void refreshAuth()}>
                  {isNe ? "फेरि जाँच्नुहोस्" : "Check again"}
                </button>
              )}
              <button type="button" className="native-btn" onClick={() => setBillingNotice(null)}>
                {isNe ? "हटाउनुहोस्" : "Dismiss"}
              </button>
            </div>
          </div>
        )}

        {chartData && showBirthEditor && typeof document !== "undefined" && createPortal(
          <div
            className="birth-editor-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="birth-editor-title"
            aria-describedby="birth-editor-desc"
            onPointerDown={(e) => {
              backdropDownRef.current = e.target === e.currentTarget;
              backdropUpRef.current = false;
            }}
            onPointerUp={(e) => {
              backdropUpRef.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
              const cleanBackdropPress =
                e.target === e.currentTarget && backdropDownRef.current && backdropUpRef.current;
              backdropDownRef.current = false;
              backdropUpRef.current = false;
              if (cleanBackdropPress) setShowBirthEditor(false);
            }}
          >
            <div className="birth-editor-sheet" id="birth-editor-sheet" tabIndex={-1}>
              <span className="birth-editor-grab" aria-hidden="true" />
              <header className="birth-editor-head">
                <div className="birth-editor-head-copy">
                  <span className="modal-eyebrow birth-editor-eyebrow">
                    <Sparkles size={12} aria-hidden="true" />
                    {isNe ? "तपाईंको जन्म विवरण" : "Your birth details"}
                  </span>
                  <h2 id="birth-editor-title" className="modal-title">
                    {isNe ? (
                      <>ताराहरूलाई <em>केही विवरण</em> चाहिन्छ।</>
                    ) : (
                      <>The stars need <em>a few details.</em></>
                    )}
                  </h2>
                  <p id="birth-editor-desc" className="modal-sub">
                    {isNe
                      ? "ठ्याक्कै जन्म समय र स्थानले कुण्डली बदल्छ। विवरण कुण्डली गणना गर्न मात्र प्रयोग हुन्छ।"
                      : "Exact birth time and place shape your Kundali. Birth details are used only to calculate this chart."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBirthEditor(false)}
                  aria-label={isNe ? "बन्द गर्नुहोस्" : "Close birth details"}
                  title={isNe ? "बन्द गर्नुहोस्" : "Close"}
                  className="birth-editor-close"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </header>
              <div
                className="birth-editor-current"
                role="group"
                aria-label={isNe ? "अहिलेको कुण्डली विवरण" : "Current chart details"}
              >
                <span className="birth-current-chip tabular-nums">
                  <Calendar size={13} aria-hidden="true" />
                  <span>{chartDateLabel}</span>
                </span>
                <span className="birth-current-chip tabular-nums">
                  <Clock size={13} aria-hidden="true" />
                  <span>{chartTimeLabel}</span>
                </span>
                {birthData.place_name && (
                  <span className="birth-current-chip">
                    <MapPin size={13} aria-hidden="true" />
                    <span>{birthData.place_name}</span>
                  </span>
                )}
              </div>
              <div className="birth-editor-body">
                <BirthForm
                  initialData={birthData}
                  onSubmit={(data) => {
                    handleCalculateChart(data);
                    setShowBirthEditor(false);
                  }}
                  onLoadSample={() => handleCalculateChart(SAMPLE_BIRTH_DATA)}
                  loading={loadingChart}
                />
              </div>
            </div>
          </div>,
          document.body
        )}

        {!chartData &&
          route.workspace !== "kundali" &&
          !["today", "calendar", "goals", "checkin"].includes(route.workspace) && (
            <BirthForm
              initialData={birthData}
              onSubmit={handleCalculateChart}
              onLoadSample={() => handleCalculateChart(SAMPLE_BIRTH_DATA)}
              loading={loadingChart}
            />
          )}

        {chartError && (
          <div
            className="card"
            style={{ padding: "var(--space-4)", color: "var(--rose)", borderColor: "var(--rose)" }}
            role="alert"
          >
            {isNe ? "कुण्डली गणना हुन सकेन: " : "Could not cast the chart: "}{chartError}
          </div>
        )}

        {printNotice && (
          <div
            className="card"
            style={{
              padding: "var(--space-3) var(--space-4)",
              color: "var(--gold-bright)",
              borderColor: "var(--gold-border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--space-3)",
              fontSize: "var(--type-small)",
            }}
            role="status"
          >
            <span>{printNotice}</span>
            <button
              type="button"
              className="native-btn"
              onClick={() => setPrintNotice(null)}
              style={{ padding: "6px 12px", minHeight: "36px" }}
            >
              {isNe ? "बन्द गर्नुहोस्" : "Dismiss"}
            </button>
          </div>
        )}

        {route.workspace === "today" && (
          <TodayWorkspace
            subTab={route.subTab}
            onSubTabChange={handleSubTabChange}
            birthData={birthData}
            hasChart={!!chartData}
            onCreateChart={() => handleWorkspaceChange("kundali")}
            onAsk={handlePlannerAsk}
            onNavigateTiming={() => updateRoute({ workspace: "timing", subTab: "dasha" })}
          />
        )}

        {route.workspace === "calendar" &&
          (chartData ? (
            <PlannerCalendar birthData={birthData} hasChart onAsk={handlePlannerAsk} />
          ) : (
            <PlannerPreview kind="calendar" onCreateChart={() => handleWorkspaceChange("kundali")} />
          ))}

        {route.workspace === "goals" &&
          (chartData ? (
            <PlannerGoals birthData={birthData} hasChart onAsk={handlePlannerAsk} />
          ) : (
            <PlannerPreview kind="goals" onCreateChart={() => handleWorkspaceChange("kundali")} />
          ))}

        {route.workspace === "checkin" &&
          (chartData ? (
            <PlannerCheckin birthData={birthData} hasChart />
          ) : (
            <PlannerPreview kind="checkin" onCreateChart={() => handleWorkspaceChange("kundali")} />
          ))}

        {route.workspace === "kundali" && !chartData && (
          <LandingHome
            birthData={birthData}
            sampleChart={sampleChart}
            loadingChart={loadingChart}
            onSubmitBirth={handleCalculateChart}
            onLoadSample={() => handleCalculateChart(SAMPLE_BIRTH_DATA)}
            onNavigateWorkspace={(ws, st) =>
              updateRoute({
                workspace: ws,
                subTab: st || WORKSPACE_DEFAULT_SUBTAB[ws],
              })
            }
            onOpenLegal={() => setLegalModalOpen(true)}
          />
        )}

        {route.workspace === "kundali" && chartData && (
          <KundaliWorkspace
            subTab={route.subTab}
            onSubTabChange={handleSubTabChange}
            birthData={birthData}
            chartData={chartData}
            loadingChart={loadingChart}
            chartError={chartError}
            selectedVarga={selectedVarga}
            onVargaChange={handleVargaChange}
            onPrintCheena={handlePrintCheena}
            onAsk={handlePlannerAsk}
            onOpenPlanner={() => handleWorkspaceChange("today")}
          />
        )}

        {route.workspace === "timing" && (
          <TimingWorkspace
            subTab={route.subTab}
            onSubTabChange={handleSubTabChange}
            birthData={birthData}
            chartData={chartData}
            onNavigateToKundali={() => handleWorkspaceChange("kundali")}
          />
        )}

        {route.workspace === "milan" && (
          <MilanWorkspace
            subTab={route.subTab}
            onSubTabChange={handleSubTabChange}
            birthData={birthData}
            hasChart={!!chartData}
            onCreateChart={() => handleWorkspaceChange("kundali")}
          />
        )}

        {route.workspace === "consult" && (
          <ConsultWorkspace
            subTab={route.subTab}
            onSubTabChange={handleSubTabChange}
            birthData={birthData}
            hasChart={!!chartData}
            onCreateChart={() => handleWorkspaceChange("kundali")}
            askRequest={askRequest}
            onAskRequestConsumed={() => setAskRequest(null)}
          />
        )}

        {chartData && <CheenaPrintView chart={chartData} birth={birthData} />}
      </main>

      <BottomNav
        activeWorkspace={navActiveWorkspace}
        onWorkspaceChange={handleWorkspaceChange}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={(workspace, subTab) => updateRoute({ workspace, subTab })}
        hasChart={!!chartData}
        onEditBirth={() => setShowBirthEditor(true)}
        onLoadSample={() => {
          void handleCalculateChart(SAMPLE_BIRTH_DATA);
        }}
        onPrintCheena={handlePrintCheena}
      />

      {legalModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--bg-overlay)",
            backdropFilter: "blur(8px)",
            zIndex: 300,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "var(--space-5)",
          }}
          onClick={() => setLegalModalOpen(false)}
        >
          <div
            ref={legalDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
            tabIndex={-1}
            className="card"
            style={{
              maxWidth: "680px",
              width: "100%",
              padding: "var(--space-8)",
              maxHeight: "85vh",
              overflowY: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--space-4)",
              }}
            >
              <h2
                id="legal-modal-title"
                style={{ fontSize: "1.15rem", fontWeight: 600, color: "var(--text-high)", display: "flex", alignItems: "center", gap: "var(--space-2)" }}
              >
                <BookOpen size={18} color="var(--gold-vivid)" aria-hidden="true" />
                Legal, Licensing &amp; Classical Rights
              </h2>
              <button
                type="button"
                onClick={() => setLegalModalOpen(false)}
                className="btn-ghost legal-modal-close"
                aria-label={isNe ? "कानुनी सूचना बन्द गर्नुहोस्" : "Close legal notice"}
                title={isNe ? "बन्द गर्नुहोस्" : "Close"}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", fontSize: "var(--type-label)", color: "var(--text-high)", lineHeight: 1.6 }}>
              <div style={{ padding: "12px 16px", background: "var(--gold-dim)", borderRadius: "var(--radius-sm)", border: "1px solid var(--gold-border)" }}>
                <strong style={{ color: "var(--gold-bright)" }}>Swiss Ephemeris Dual Licensing (Astrodienst AG / pyswisseph):</strong>
                <p style={{ marginTop: "4px", color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                  The astronomical engine uses Swiss Ephemeris (`pyswisseph`), copyright © 1997–2026 Astrodienst AG.
                  Mero Nakshatra is released as open source under GNU AGPL-3.0. Closed-source commercial products incorporating
                  Swiss Ephemeris require a commercial license directly from Astrodienst AG.
                </p>
              </div>

              <div>
                <strong style={{ color: "var(--cyan-vivid)" }}>Classical Scripture Attribution:</strong>
                <ul style={{ marginTop: "6px", paddingLeft: "18px", color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                  <li><strong>Brihat Parashara Hora Shastra (BPHS):</strong> Root Sanskrit verses in public domain; English commentary (R. Santhanam 1984) referenced for educational study.</li>
                  <li><strong>Saravali &amp; Phaladeepika:</strong> Classical Sanskrit treatises in public domain.</li>
                  <li><strong>Modern Commentaries:</strong> Indexed as fair use research excerpts for scriptural grounding.</li>
                </ul>
              </div>

              <div style={{ padding: "12px 16px", background: "var(--emerald-dim)", borderRadius: "var(--radius-sm)", border: "1px solid rgba(16,185,129,0.25)" }}>
                <strong style={{ color: "var(--emerald)" }}>Privacy and Data Use:</strong>
                <p style={{ marginTop: "4px", color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                  Birth details are used in memory to calculate your chart and are not saved to our database. Guest charts and chat history stay in your browser. Saved charts are stored only when you sign in and choose to save them, and you can delete them at any time. Server logs scrub coordinates, place names and search terms.
                </p>
                <p style={{ marginTop: "6px", color: "var(--text-mid)", fontSize: "var(--type-micro)" }}>
                  <Link href="/privacy" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>Read the full Privacy Policy</Link>
                  {" · "}
                  <Link href="/terms" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>Terms of Use</Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="no-print app-footer">
        <div className="app-footer-brand">
          <span>Mero Nakshatra</span>
          <span className="app-footer-sep" aria-hidden="true">·</span>
          <span>Swiss Ephemeris</span>
          <span className="app-footer-sep" aria-hidden="true">·</span>
          <span>
            {isNe ? "अयनांश" : "Ayanamsa"} {footerAyanamsa}
          </span>
          <span className="app-footer-sep" aria-hidden="true">·</span>
          <span>{footerHouseSystem}</span>
        </div>
        <div className="app-footer-links">
          <button type="button" onClick={() => setLegalModalOpen(true)}>
            {isNe ? "इजाजतपत्र र कानुनी" : "Licensing & Legal"}
          </button>
          <Link href="/privacy">{isNe ? "गोपनीयता" : "Privacy"}</Link>
          <Link href="/terms">{isNe ? "सर्तहरू" : "Terms"}</Link>
        </div>
      </footer>
    </div>
  );
}
