"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, Check, Edit3, FileText, GitCompare, Plus, MessageSquare, Share2, Trash2, X } from "lucide-react";
import { SavedChartCompare } from "@/components/SavedChartCompare";
import { BirthDataInput, ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { formatDateByLang, formatNumber } from "@/lib/i18n/formatters";
import { formatProvenanceStamp } from "@/lib/birthValidation";
import { encodeChartHash } from "@/lib/chartShare";
import { en } from "@/lib/i18n/dictionaries/en";
import { canonicalPlanetName } from "@/lib/dashaTree";
import {
  SavedChartItem,
  deleteUserChart,
  fetchSavedCharts,
  saveUserChart,
} from "@/lib/api";

interface Props {
  birthData: BirthDataInput;
  chartData: ChartData | null;
  isEditing?: boolean;
  onEditBirth: () => void;
  onOpenCheena: () => void;
  onOpenConsult?: () => void;
  onSelectChart?: (data: BirthDataInput) => void;
}

export const ActiveNativeBar: React.FC<Props> = ({
  birthData,
  chartData,
  isEditing = false,
  onEditBirth,
  onOpenCheena,
  onOpenConsult,
  onSelectChart,
}) => {
  const { t, lang } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const isNe = lang === "ne";

  const [savedCharts, setSavedCharts] = useState<SavedChartItem[]>([]);
  const [selectedSavedId, setSelectedSavedId] = useState<string>("");
  const [addingSave, setAddingSave] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const autoLoadedUserRef = useRef<string | null>(null);
  const onSelectChartRef = useRef(onSelectChart);
  const userRef = useRef(user);
  const [compareOpen, setCompareOpen] = useState(false);
  const closeCompare = useCallback(() => setCompareOpen(false), []);

  // Keep the latest callbacks in refs so reloading saved charts depends only
  // on the signed-in user, not on parent render identity.
  useEffect(() => {
    onSelectChartRef.current = onSelectChart;
    userRef.current = user;
  }, [onSelectChart, user]);

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}${window.location.pathname}${encodeChartHash(birthData)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      window.location.hash = encodeChartHash(birthData);
    }
  };

  const loadSaved = useCallback(async () => {
    const currentUser = userRef.current;
    if (!currentUser) {
      setSavedCharts([]);
      setSelectedSavedId("");
      autoLoadedUserRef.current = null;
      return;
    }
    let items: SavedChartItem[];
    try {
      items = await fetchSavedCharts();
      setSavedCharts(items);
      setSaveError(null);
    } catch {
      setSaveError(isNe ? "सुरक्षित कुण्डलीहरू लोड हुन सकेनन्।" : "Saved charts could not be loaded.");
      return;
    }
    const selectChart = onSelectChartRef.current;
    if (items.length > 0 && autoLoadedUserRef.current !== currentUser.id && selectChart) {
      autoLoadedUserRef.current = currentUser.id;
      setSelectedSavedId(items[0].id);
      selectChart(items[0].birth);
    }
  }, [isNe]);

  useEffect(() => {
    if (!user?.id) {
      setSavedCharts([]);
      setSelectedSavedId("");
      autoLoadedUserRef.current = null;
      return;
    }
    void loadSaved();
  }, [user?.id, loadSaved]);

  const handleQuickSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      openAuthModal();
      return;
    }
    if (!addingSave) {
      setSaveLabel(birthData.place_name || `${birthData.year}-${birthData.month}-${birthData.day}`);
      setAddingSave(true);
      return;
    }
    const finalLabel =
      saveLabel.trim() || birthData.place_name || `${birthData.year}-${birthData.month}-${birthData.day}`;
    setSaving(true);
    setSaveError(null);
    try {
      const created = await saveUserChart(finalLabel, birthData);
      setSavedCharts((prev) => [created, ...prev]);
      setSelectedSavedId(created.id);
      setAddingSave(false);
      setSaveLabel("");
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setSaveError(
        isNe
          ? `कुण्डली सुरक्षित हुन सकेन${detail}। फेरि प्रयास गर्नुहोस्।`
          : `Could not save the chart${detail}. Please try again.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedSavedId) return;
    setSaveError(null);
    try {
      await deleteUserChart(selectedSavedId);
      setSavedCharts((prev) => prev.filter((c) => c.id !== selectedSavedId));
      setSelectedSavedId("");
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setSaveError(
        isNe
          ? `कुण्डली मेटाउन सकेन${detail}। फेरि प्रयास गर्नुहोस्।`
          : `Could not delete the chart${detail}. Please try again.`
      );
    }
  };

  const moon = chartData?.planets.find((p) => p.name === "Moon");
  const currentMd = chartData?.dashas?.current_md?.lord;
  const currentAd = chartData?.dashas?.current_ad?.lord;

  const dateStr = formatDateByLang(birthData.year, birthData.month, birthData.day, lang);
  const timeStr = `${formatNumber(String(birthData.hour).padStart(2, "0"), lang)}:${formatNumber(
    String(birthData.minute).padStart(2, "0"),
    lang
  )}`;

  const signLabel = (s: string) => t.zodiac.signs[s as keyof typeof t.zodiac.signs] ?? s;
  const planetLabel = (p: string) => {
    const key = canonicalPlanetName(p);
    return t.planets.names[key as keyof typeof t.planets.names] ?? key;
  };
  const nakLabel = (n: string) => {
    if (!isNe) return n;
    const idx = en.nakshatras.names.indexOf(n);
    return (idx >= 0 ? t.nakshatras.names[idx] : undefined) ?? n;
  };
  const provenance = formatProvenanceStamp(birthData.ayanamsa, birthData.house_system)
    .replace("Whole Sign", isNe ? "पूर्ण राशि" : "Whole Sign")
    .replace("Equal House", isNe ? "समान भाव" : "Equal House")
    .replace("Swiss Ephemeris", isNe ? "स्विस एफेमेरिस" : "Swiss Ephemeris");

  return (
    <div className="active-native-bar" role="region" aria-label={isNe ? "सक्रिय जन्म विवरण" : "Active native summary"}>
      <div className="active-native-facts">
        <span className="native-place">
          {birthData.place_name || `${birthData.latitude.toFixed(2)}, ${birthData.longitude.toFixed(2)}`}
        </span>
        <span className="native-sep" aria-hidden="true">·</span>
        <span className="tabular-nums">{dateStr} {timeStr}</span>

        {chartData && (
          <>
            <span className="native-sep" aria-hidden="true">·</span>
            <span>
              <strong className="native-k">{isNe ? "लग्न" : "Lagna"}:</strong>{" "}
              {signLabel(chartData.ascendant.sign)}
            </span>
          </>
        )}

        {moon && (
          <>
            <span className="native-sep" aria-hidden="true">·</span>
            <span>
              <strong className="native-k">{isNe ? "चन्द्र" : "Moon"}:</strong>{" "}
              {signLabel(moon.sign)} ({nakLabel(moon.nakshatra)})
            </span>
          </>
        )}

        {currentMd && (
          <>
            <span className="native-sep" aria-hidden="true">·</span>
            <span>
              <strong className="native-k">{isNe ? "दशा" : "Dasha"}:</strong>{" "}
              {planetLabel(currentMd)}
              {currentAd ? ` / ${planetLabel(currentAd)}` : ""}
            </span>
          </>
        )}

        <span className="native-sep" aria-hidden="true">·</span>
        <span
          style={{
            fontSize: "var(--type-micro)",
            color: "var(--text-low)",
            fontFamily: "var(--font-mono)",
          }}
          title={isNe ? "गणना स्रोत" : "Calculation provenance"}
        >
          {provenance}
        </span>

        {birthData.birth_time_confidence && birthData.birth_time_confidence !== "exact" && (
          <span
            className={`badge ${birthData.birth_time_confidence === "unknown" ? "badge-amber" : "badge-gold"}`}
            style={{ fontSize: "11px" }}
          >
            {birthData.birth_time_confidence === "unknown"
              ? isNe ? "समय अज्ञात" : "Time Unknown"
              : isNe ? "अनुमानित समय" : "Approx. Time"}
          </span>
        )}
      </div>

      <div className="active-native-actions">
        {saveError && (
          <span
            role="alert"
            style={{ fontSize: "var(--type-micro)", color: "var(--rose)", maxWidth: "260px", lineHeight: 1.3 }}
          >
            {saveError}
          </span>
        )}
        {user && savedCharts.length > 0 && onSelectChart && (
          <>
            <select
              aria-label={isNe ? "सुरक्षित कुण्डली छान्नुहोस्" : "Switch saved chart"}
              value={selectedSavedId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedSavedId(id);
                const found = savedCharts.find((c) => c.id === id);
                if (found) onSelectChart(found.birth);
              }}
              className="native-btn"
              style={{ maxWidth: "160px", paddingRight: "20px" }}
            >
              <option value="" disabled>
                {isNe ? `मेरो कुण्डली (${savedCharts.length})` : `My Charts (${savedCharts.length})`}
              </option>
              {savedCharts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {selectedSavedId && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="native-btn"
                aria-label={isNe ? "छानिएको कुण्डली मेटाउनुहोस्" : "Delete selected chart"}
                title={isNe ? "मेटाउनुहोस्" : "Delete selected chart"}
                style={{ color: "var(--rose)" }}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            )}
          </>
        )}

        {addingSave ? (
          <form onSubmit={handleQuickSave} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <input
              type="text"
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              aria-label={isNe ? "कुण्डली नाम" : "Chart name"}
              placeholder={isNe ? "कुण्डली नाम..." : "Chart name..."}
              className="obs-input"
              style={{ width: "130px", padding: "4px 8px", fontSize: "var(--type-micro)" }}
            />
            <button type="submit" disabled={saving} className="native-btn native-btn-accent">
              {saving ? "..." : (isNe ? "थप्नुहोस्" : "Save")}
            </button>
            <button
              type="button"
              onClick={() => setAddingSave(false)}
              className="native-btn"
              aria-label={isNe ? "रद्द" : "Cancel"}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => handleQuickSave()}
            disabled={saving}
            className="native-btn"
            aria-label={user ? (isNe ? "कुण्डली सुरक्षित गर्नुहोस्" : "Save chart") : (isNe ? "कुण्डली सुरक्षित गर्न साइन इन गर्नुहोस्" : "Sign in to save charts")}
            title={user ? (isNe ? "नयाँ कुण्डली थप्नुहोस्" : "Save / append current chart") : (isNe ? "कुण्डली सुरक्षित गर्न साइन इन गर्नुहोस्" : "Sign in to save charts")}
          >
            {user ? <Plus size={13} aria-hidden="true" /> : <Bookmark size={13} aria-hidden="true" />}
            <span className="native-btn-label">{user ? (isNe ? "थप्नुहोस्" : "Save") : (isNe ? "कुण्डली सुरक्षित" : "Save Chart")}</span>
          </button>
        )}

        {savedCharts.length >= 2 && onSelectChart && (
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="native-btn"
            aria-label={isNe ? "सुरक्षित कुण्डलीहरू तुलना गर्नुहोस्" : "Compare saved charts"}
            title={isNe ? "सुरक्षित कुण्डलीहरू तुलना गर्नुहोस्" : "Compare saved charts side by side"}
          >
            <GitCompare size={13} aria-hidden="true" />
            <span className="native-btn-label">{isNe ? "तुलना" : "Compare"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="native-btn"
          aria-label={
            copiedShare
              ? isNe ? "कुण्डली लिङ्क कपी भयो" : "Chart link copied"
              : isNe ? "कुण्डली लिङ्क कपी गर्नुहोस्" : "Copy shareable chart link"
          }
          title={isNe ? "कुण्डली लिङ्क कपी गर्नुहोस्" : "Copy shareable chart link"}
        >
          {copiedShare ? <Check size={13} aria-hidden="true" /> : <Share2 size={13} aria-hidden="true" />}
          <span className="native-btn-label">{copiedShare ? (isNe ? "कपी भयो" : "Copied") : (isNe ? "सेयर" : "Share")}</span>
        </button>
        {copiedShare && (
          <span
            role="status"
            style={{
              position: "absolute",
              width: "1px",
              height: "1px",
              padding: 0,
              margin: "-1px",
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
              whiteSpace: "nowrap",
              border: 0,
            }}
          >
            {isNe ? "कुण्डली लिङ्क कपी भयो" : "Chart link copied"}
          </span>
        )}
        <button
          type="button"
          onClick={onEditBirth}
          className={`native-btn${isEditing ? " native-btn-accent" : ""}`}
          aria-expanded={isEditing}
          aria-label={isEditing ? (isNe ? "जन्म विवरण बन्द गर्नुहोस्" : "Close birth details") : (isNe ? "जन्म विवरण सम्पादन गर्नुहोस्" : "Edit birth details")}
          title={isNe ? "जन्म विवरण सम्पादन गर्नुहोस्" : "Edit birth details"}
        >
          {isEditing ? <X size={13} aria-hidden="true" /> : <Edit3 size={13} aria-hidden="true" />}
          <span className="native-btn-label">{isEditing ? (isNe ? "बन्द" : "Close") : (isNe ? "विवरण सम्पादन" : "Edit Birth")}</span>
        </button>
        <button
          type="button"
          onClick={onOpenCheena}
          className="native-btn native-btn-accent"
          aria-label={isNe ? "चिना PDF खोल्नुहोस्" : "Open Cheena PDF"}
          title={isNe ? "चिना PDF खोल्नुहोस्" : "Open Cheena PDF"}
        >
          <FileText size={13} aria-hidden="true" />
          <span className="native-btn-label">{isNe ? "चिना PDF" : "Cheena PDF"}</span>
        </button>
        {onOpenConsult && (
          <button
            type="button"
            onClick={onOpenConsult}
            className="native-btn native-btn-accent"
            aria-label={isNe ? "वैदिक ज्योतिषसँग प्रश्न सोध्नुहोस्" : "Ask a question about this chart"}
            title={isNe ? "वैदिक ज्योतिषसँग प्रश्न सोध्नुहोस्" : "Ask a question about this chart"}
          >
            <MessageSquare size={13} aria-hidden="true" />
            <span className="native-btn-label">{isNe ? "AI परामर्श" : "Ask AI"}</span>
          </button>
        )}
      </div>

      <SavedChartCompare
        open={compareOpen}
        onClose={closeCompare}
        charts={savedCharts}
        initialAId={selectedSavedId}
      />
    </div>
  );
};
