"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  Compass,
  CornerDownLeft,
  FileText,
  Heart,
  LayoutGrid,
  Pencil,
  Search,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import type { WorkspaceId } from "@/lib/workspaceRouting";
import { WORKSPACE_DEFAULT_SUBTAB } from "@/lib/workspaceRouting";
import { WORKSPACE_META, WORKSPACE_ORDER } from "@/lib/workspaceMeta";
import { useLanguage } from "@/context/LanguageContext";
import { useDialogFocus } from "@/lib/useDialogFocus";

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (workspace: WorkspaceId, subTab: string) => void;
  hasChart: boolean;
  onEditBirth?: () => void;
  onLoadSample?: () => void;
  onPrintCheena?: () => void;
}

interface PaletteItem {
  id: string;
  groupEn: string;
  groupNe: string;
  title: string;
  detail: string;
  icon: React.ReactNode;
  search: string;
  run: () => void;
}

const WORKSPACE_ICONS: Record<WorkspaceId, React.ElementType> = {
  today: Sun,
  calendar: CalendarDays,
  goals: Target,
  checkin: CheckSquare,
  kundali: LayoutGrid,
  timing: Compass,
  milan: Heart,
  consult: Sparkles,
};

/**
 * Global quick-jump dialog (Ctrl/⌘+K). It lists every workspace, every tab
 * and the common chart actions, and works with the keyboard alone.
 */
export const CommandPalette: React.FC<Props> = ({
  open,
  onClose,
  onNavigate,
  hasChart,
  onEditBirth,
  onLoadSample,
  onPrintCheena,
}) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose, { initialFocusRef: inputRef });

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = [];

    for (const id of WORKSPACE_ORDER) {
      const meta = WORKSPACE_META[id];
      const Icon = WORKSPACE_ICONS[id];
      out.push({
        id: `ws-${id}`,
        groupEn: "Workspaces",
        groupNe: "कार्यक्षेत्र",
        title: isNe ? meta.nameNe : meta.nameEn,
        detail: isNe ? meta.titleNe : meta.titleEn,
        icon: <Icon size={15} aria-hidden="true" />,
        search: `${meta.nameEn} ${meta.nameNe} ${meta.titleEn} ${meta.titleNe}`,
        run: () => onNavigate(id, WORKSPACE_DEFAULT_SUBTAB[id]),
      });
    }

    for (const id of WORKSPACE_ORDER) {
      const meta = WORKSPACE_META[id];
      for (const tab of meta.tabs) {
        out.push({
          id: `tab-${id}-${tab.id}`,
          groupEn: "Pages & tabs",
          groupNe: "पृष्ठ र ट्याब",
          title: isNe ? tab.labelNe : tab.labelEn,
          detail: `${isNe ? meta.nameNe : meta.nameEn} · ${isNe ? tab.descNe : tab.descEn}`,
          icon: <ArrowRight size={14} aria-hidden="true" />,
          search: `${tab.labelEn} ${tab.labelNe} ${tab.descEn} ${tab.descNe} ${meta.nameEn} ${meta.nameNe}`,
          run: () => onNavigate(id, tab.id),
        });
      }
    }

    if (hasChart && onEditBirth) {
      out.push({
        id: "action-edit-birth",
        groupEn: "Quick actions",
        groupNe: "द्रुत काम",
        title: isNe ? "जन्म विवरण सम्पादन" : "Edit birth details",
        detail: isNe ? "समय, मिति वा स्थान बदल्नुहोस्" : "Change date, time or place",
        icon: <Pencil size={14} aria-hidden="true" />,
        search: "edit birth details change date time place जन्म विवरण सम्पादन",
        run: () => onEditBirth(),
      });
    }
    if (onLoadSample) {
      out.push({
        id: "action-sample",
        groupEn: "Quick actions",
        groupNe: "द्रुत काम",
        title: isNe ? "नमूना कुण्डली हेर्नुहोस्" : "Open the sample chart",
        detail: isNe ? "पुणे, १५ मे १९९०" : "Pune · 15 May 1990",
        icon: <Sparkles size={14} aria-hidden="true" />,
        search: "sample chart example demo नमूना कुण्डली",
        run: () => onLoadSample(),
      });
    }
    if (hasChart && onPrintCheena) {
      out.push({
        id: "action-cheena",
        groupEn: "Quick actions",
        groupNe: "द्रुत काम",
        title: isNe ? "चिना प्रिन्ट / PDF" : "Print Cheena / PDF",
        detail: isNe ? "प्रिन्ट संवाद खोल्नुहोस्" : "Open the print dialog",
        icon: <FileText size={14} aria-hidden="true" />,
        search: "print cheena pdf जन्म पत्रिका चिना",
        run: () => onPrintCheena(),
      });
    }
    out.push({
      id: "action-ask",
      groupEn: "Quick actions",
      groupNe: "द्रुत काम",
      title: isNe ? "AI परामर्श खोल्नुहोस्" : "Ask the AI astrologer",
      detail: isNe ? "शास्त्र-आधारित उत्तर" : "A reading grounded in scripture",
      icon: <Sun size={14} aria-hidden="true" />,
      search: "ask ai consultation question परामर्श प्रश्न",
      run: () => onNavigate("consult", "ask"),
    });

    return out;
  }, [isNe, onEditBirth, onLoadSample, onNavigate, onPrintCheena, hasChart]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const words = q.split(/\s+/);
    return items.filter((item) => {
      const hay = `${item.title} ${item.detail} ${item.search}`.toLowerCase();
      return words.every((word) => hay.includes(word));
    });
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    el?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  if (!open) return null;

  const runItem = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
      );
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      runItem(filtered[active]);
    }
  };

  return (
    <div
      className="cmdk-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="cmdk-panel"
        role="dialog"
        aria-modal="true"
        aria-label={isNe ? "छिटो जानुहोस्" : "Quick jump"}
        onKeyDown={onKeyDown}
      >
        <div className="cmdk-search-row">
          <Search size={17} aria-hidden="true" className="cmdk-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="cmdk-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              isNe
                ? "पृष्ठ, ट्याब वा काम खोज्नुहोस्..."
                : "Jump to a page, tab or action..."
            }
            role="combobox"
            aria-label={isNe ? "पृष्ठ, ट्याब वा काम खोज्नुहोस्" : "Search pages, tabs and actions"}
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-autocomplete="list"
            aria-activedescendant={filtered[active] ? `cmdk-option-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="cmdk-esc">Esc</kbd>
        </div>

        <div className="cmdk-list" id="cmdk-list" role="listbox" ref={listRef}>
          {filtered.length === 0 && (
            <div className="cmdk-empty">
              {isNe
                ? `"${query}" सँग मिल्ने पृष्ठ भेटिएन।`
                : `No page or action matches "${query}".`}
            </div>
          )}
          {filtered.map((item, index) => {
            const prev = filtered[index - 1];
            const newGroup = !prev || prev.groupEn !== item.groupEn;
            const selected = index === active;
            return (
              <React.Fragment key={item.id}>
                {newGroup && (
                  <div className="cmdk-group" role="presentation">
                    {isNe ? item.groupNe : item.groupEn}
                  </div>
                )}
                <button
                  type="button"
                  id={`cmdk-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  className={`cmdk-item${selected ? " is-active" : ""}`}
                  onMouseMove={() => setActive(index)}
                  onClick={() => runItem(item)}
                >
                  <span className="cmdk-item-icon">{item.icon}</span>
                  <span className="cmdk-item-copy">
                    <span className="cmdk-item-title">{item.title}</span>
                    <span className="cmdk-item-detail">{item.detail}</span>
                  </span>
                  {selected && (
                    <CornerDownLeft size={14} aria-hidden="true" className="cmdk-item-enter" />
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="cmdk-footer">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {isNe ? "छान्नुहोस्" : "browse"}
          </span>
          <span>
            <kbd>↵</kbd> {isNe ? "खोल्नुहोस्" : "open"}
          </span>
          <span>
            <kbd>Esc</kbd> {isNe ? "बन्द" : "close"}
          </span>
        </div>
      </div>
    </div>
  );
};
