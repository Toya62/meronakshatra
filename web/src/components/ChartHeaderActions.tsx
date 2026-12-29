"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  Edit3,
  FileText,
  GitCompare,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { SavedChartCompare } from "@/components/SavedChartCompare";
import { BirthDataInput, getBirthKey } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { encodeChartHash } from "@/lib/chartShare";
import { SavedChartItem, deleteUserChart, fetchSavedCharts, saveUserChart } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/Menu";

interface Props {
  birthData: BirthDataInput;
  isEditing?: boolean;
  showAskAi?: boolean;
  onEditBirth: () => void;
  onOpenCheena: () => void;
  onOpenConsult?: () => void;
  onSelectChart?: (data: BirthDataInput) => void;
}

/**
 * Header actions for the active chart: one primary button (Ask AI) and one
 * menu with save, share, edit, print and saved-chart controls. Keeps the
 * header slim instead of showing five buttons on every workspace.
 */
export const ChartHeaderActions: React.FC<Props> = ({
  birthData,
  isEditing = false,
  showAskAi = false,
  onEditBirth,
  onOpenCheena,
  onOpenConsult,
  onSelectChart,
}) => {
  const { lang } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const isNe = lang === "ne";

  const userId = user?.id;
  const [savedCharts, setSavedCharts] = useState<SavedChartItem[]>([]);
  const [addingSave, setAddingSave] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const closeCompare = useCallback(() => setCompareOpen(false), []);

  const currentChartKey = getBirthKey(birthData);
  const matchedSaved = savedCharts.find((c) => getBirthKey(c.birth) === currentChartKey);
  const selectedSavedId = matchedSaved?.id ?? "";
  const compareInitialId = selectedSavedId || savedCharts[0]?.id || "";

  const loadSaved = useCallback(async () => {
    if (!userId) {
      setSavedCharts([]);
      return;
    }
    try {
      setSavedCharts(await fetchSavedCharts());
    } catch {
      setSaveError(isNe ? "सुरक्षित कुण्डलीहरू लोड हुन सकेनन्।" : "Saved charts could not be loaded.");
    }
  }, [userId, isNe]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const defaultChartName = () =>
    birthData.place_name || `${birthData.year}-${birthData.month}-${birthData.day}`;

  const handleSaveSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const finalLabel = saveLabel.trim() || defaultChartName();
    setSaving(true);
    setSaveError(null);
    try {
      const created = await saveUserChart(finalLabel, birthData);
      setSavedCharts((prev) => [created, ...prev]);
      setAddingSave(false);
      setSaveLabel("");
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setSaveError(
        isNe
          ? `कुण्डली सुरक्षित हुन सकेन${detail}। फेरि प्रयास गर्नुहोस्।`
          : `Could not save the chart${detail}. Please try again.`,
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
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setSaveError(
        isNe
          ? `कुण्डली मेटाउन सकेन${detail}। फेरि प्रयास गर्नुहोस्।`
          : `Could not delete the chart${detail}. Please try again.`,
      );
    }
  };

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}${window.location.pathname}${encodeChartHash(birthData)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      window.location.hash = encodeChartHash(birthData);
    }
  };

  return (
    <>
      {showAskAi && onOpenConsult && (
        <Button
          variant="primary"
          size="sm"
          onClick={onOpenConsult}
          aria-label={isNe ? "वैदिक ज्योतिषसँग प्रश्न सोध्नुहोस्" : "Ask a question about this chart"}
          title={isNe ? "वैदिक ज्योतिषसँग प्रश्न सोध्नुहोस्" : "Ask a question about this chart"}
        >
          <MessageSquare size={14} aria-hidden="true" />
          <span>{isNe ? "AI परामर्श" : "Ask AI"}</span>
        </Button>
      )}

      <Menu
        label={isNe ? "कुण्डली कार्यहरू" : "Chart actions"}
        triggerTitle={isNe ? "कुण्डली कार्यहरू" : "Chart actions"}
        triggerClassName="page-head-more"
        trigger={
          <>
            <MoreHorizontal size={15} aria-hidden="true" />
            <span className="page-head-more-label">{isNe ? "थप" : "More"}</span>
          </>
        }
      >
        {(close) => (
          <>
            {saveError && (
              <p className="ui-menu-hint" role="alert" style={{ color: "var(--rose)" }}>
                {saveError}
              </p>
            )}

            {addingSave ? (
              <form className="ui-menu-field" onSubmit={handleSaveSubmit}>
                <label htmlFor="chart-save-name">{isNe ? "कुण्डलीको नाम" : "Chart name"}</label>
                <div className="ui-menu-row">
                  <input
                    id="chart-save-name"
                    type="text"
                    value={saveLabel}
                    onChange={(e) => setSaveLabel(e.target.value)}
                    placeholder={isNe ? "कुण्डली नाम..." : "Chart name..."}
                    autoFocus
                  />
                  <Button type="submit" variant="primary" size="sm" loading={saving}>
                    {isNe ? "सुरक्षित" : "Save"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setAddingSave(false);
                      setSaveLabel("");
                    }}
                    aria-label={isNe ? "रद्द गर्नुहोस्" : "Cancel save"}
                  >
                    <X size={14} aria-hidden="true" />
                  </Button>
                </div>
              </form>
            ) : (
              <MenuItem
                icon={user ? <Plus size={15} /> : <Bookmark size={15} />}
                onClick={() => {
                  if (!user) {
                    openAuthModal();
                    close();
                    return;
                  }
                  setSaveError(null);
                  setSaveLabel(defaultChartName());
                  setAddingSave(true);
                }}
              >
                {user
                  ? isNe
                    ? "हालको कुण्डली सुरक्षित गर्नुहोस्"
                    : "Save this chart"
                  : isNe
                    ? "कुण्डली सुरक्षित गर्न साइन इन गर्नुहोस्"
                    : "Sign in to save charts"}
              </MenuItem>
            )}

            <MenuItem
              icon={copiedShare ? <Check size={15} /> : <Share2 size={15} />}
              onClick={() => void handleCopyShareLink()}
            >
              {copiedShare
                ? isNe
                  ? "लिङ्क कपी भयो"
                  : "Link copied"
                : isNe
                  ? "सेयर लिङ्क कपी गर्नुहोस्"
                  : "Copy share link"}
            </MenuItem>

            <MenuItem
              icon={<Edit3 size={15} />}
              onClick={() => {
                onEditBirth();
                close();
              }}
            >
              {isEditing
                ? isNe
                  ? "जन्म विवरण बन्द गर्नुहोस्"
                  : "Close birth editor"
                : isNe
                  ? "जन्म विवरण सम्पादन गर्नुहोस्"
                  : "Edit birth details"}
            </MenuItem>

            <MenuItem
              icon={<FileText size={15} />}
              onClick={() => {
                onOpenCheena();
                close();
              }}
            >
              {isNe ? "चिना PDF खोल्नुहोस्" : "Print Cheena PDF"}
            </MenuItem>

            {savedCharts.length >= 2 && onSelectChart && (
              <MenuItem
                icon={<GitCompare size={15} />}
                onClick={() => {
                  setCompareOpen(true);
                  close();
                }}
              >
                {isNe ? "सुरक्षित कुण्डलीहरू तुलना गर्नुहोस्" : "Compare saved charts"}
              </MenuItem>
            )}

            {user && savedCharts.length > 0 && onSelectChart && (
              <>
                <MenuSeparator />
                <MenuLabel>{isNe ? "सुरक्षित कुण्डलीहरू" : "Saved charts"}</MenuLabel>
                <div className="ui-menu-field">
                  <div className="ui-menu-row">
                    <select
                      aria-label={isNe ? "सुरक्षित कुण्डली छान्नुहोस्" : "Switch saved chart"}
                      value={matchedSaved ? matchedSaved.id : "__current__"}
                      onChange={(e) => {
                        const found = savedCharts.find((c) => c.id === e.target.value);
                        if (found) {
                          onSelectChart(found.birth);
                          close();
                        }
                      }}
                    >
                      {!matchedSaved && (
                        <option value="__current__">
                          {isNe ? "हालको कुण्डली (सुरक्षित छैन)" : "Current chart (not saved)"}
                        </option>
                      )}
                      {savedCharts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {selectedSavedId && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void handleDeleteSelected()}
                        aria-label={isNe ? "छानिएको कुण्डली मेटाउनुहोस्" : "Delete selected chart"}
                        title={isNe ? "मेटाउनुहोस्" : "Delete selected chart"}
                        style={{ color: "var(--rose)" }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </Menu>

      <SavedChartCompare
        open={compareOpen}
        onClose={closeCompare}
        charts={savedCharts}
        initialAId={compareInitialId}
      />
    </>
  );
};
