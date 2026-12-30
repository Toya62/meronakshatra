"use client";

import React from "react";
import {
  CalendarDays,
  CheckSquare,
  Compass,
  Heart,
  LayoutGrid,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import type { WorkspaceId } from "@/lib/workspaceRouting";
import type { BirthDataInput, ChartData } from "@/lib/types";
import { getWorkspaceMeta, getWorkspaceTabMeta } from "@/lib/workspaceMeta";
import { useLanguage } from "@/context/LanguageContext";
import { formatDateByLang, formatNumber } from "@/lib/i18n/formatters";
import { formatProvenanceStamp } from "@/lib/birthValidation";
import { canonicalPlanetName } from "@/lib/dashaTree";
import { en } from "@/lib/i18n/dictionaries/en";
import { Badge } from "@/components/ui/Badge";
import { ChartHeaderActions } from "@/components/ChartHeaderActions";

interface Props {
  workspace: WorkspaceId;
  subTab: string;
  birthData?: BirthDataInput;
  chartData?: ChartData | null;
  isEditing?: boolean;
  onEditBirth?: () => void;
  onOpenCheena?: () => void;
  onOpenConsult?: () => void;
  onSelectChart?: (data: BirthDataInput) => void;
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
 * The single page header for every workspace. It carries the workspace
 * title, the active tab summary, the chart facts and the chart actions in
 * one slim block. Views below no longer repeat the page title.
 */
export const WorkspaceHeader: React.FC<Props> = ({
  workspace,
  subTab,
  birthData,
  chartData,
  isEditing = false,
  onEditBirth,
  onOpenCheena,
  onOpenConsult,
  onSelectChart,
}) => {
  const { t, lang } = useLanguage();
  const isNe = lang === "ne";
  const meta = getWorkspaceMeta(workspace);
  const tab = getWorkspaceTabMeta(workspace, subTab);
  const Icon = WORKSPACE_ICONS[workspace];
  const desc = tab ? (isNe ? tab.descNe : tab.descEn) : isNe ? meta.descNe : meta.descEn;

  const signLabel = (sign: string) => (t.zodiac.signs as Record<string, string>)[sign] ?? sign;
  const planetLabel = (planet: string) => {
    const key = canonicalPlanetName(planet);
    return (t.planets.names as Record<string, string>)[key] ?? key;
  };
  const nakLabel = (nakshatra: string) => {
    if (!isNe) return nakshatra;
    const idx = en.nakshatras.names.indexOf(nakshatra);
    return (idx >= 0 ? (t.nakshatras.names[idx] as string) : undefined) ?? nakshatra;
  };

  const hasChart = Boolean(chartData && birthData);
  const showActions = hasChart && Boolean(onEditBirth && onOpenCheena);

  let context: React.ReactNode = null;
  if (chartData && birthData) {
    const dateStr = formatDateByLang(birthData.year, birthData.month, birthData.day, lang);
    const hour = formatNumber(String(birthData.hour).padStart(2, "0"), lang);
    const minute = formatNumber(String(birthData.minute).padStart(2, "0"), lang);
    const place =
      birthData.place_name || `${birthData.latitude.toFixed(2)}, ${birthData.longitude.toFixed(2)}`;
    const moon = chartData.planets.find((p) => p.name === "Moon");
    const currentMd = chartData.dashas?.current_md?.lord;
    const currentAd = chartData.dashas?.current_ad?.lord;
    const confidence =
      birthData.birth_time_confidence && birthData.birth_time_confidence !== "exact"
        ? birthData.birth_time_confidence
        : null;
    const provenance = formatProvenanceStamp(birthData.ayanamsa, birthData.house_system)
      .replace("Whole Sign", isNe ? "पूर्ण राशि" : "Whole Sign")
      .replace("Equal House", isNe ? "समान भाव" : "Equal House")
      .replace("Swiss Ephemeris", isNe ? "स्विस एफेमेरिस" : "Swiss Ephemeris");

    context = (
      <div className="page-head-context">
        <span className="page-head-fact page-head-fact--place">{place}</span>
        <span className="page-head-sep" aria-hidden="true">
          ·
        </span>
        <span className="page-head-fact tabular-nums">
          {dateStr} {hour}:{minute}
        </span>
        {chartData.ascendant?.sign && (
          <>
            <span className="page-head-sep" aria-hidden="true">
              ·
            </span>
            <span className="page-head-fact">
              <span className="page-head-k">{isNe ? "लग्न" : "Lagna"}</span>
              {signLabel(chartData.ascendant.sign)}
            </span>
          </>
        )}
        {moon && (
          <>
            <span className="page-head-sep" aria-hidden="true">
              ·
            </span>
            <span className="page-head-fact">
              <span className="page-head-k">{isNe ? "चन्द्र" : "Moon"}</span>
              {signLabel(moon.sign)} ({nakLabel(moon.nakshatra)})
            </span>
          </>
        )}
        {currentMd && (
          <>
            <span className="page-head-sep" aria-hidden="true">
              ·
            </span>
            <span className="page-head-fact">
              <span className="page-head-k">{isNe ? "दशा" : "Dasha"}</span>
              {planetLabel(currentMd)}
              {currentAd ? ` / ${planetLabel(currentAd)}` : ""}
            </span>
          </>
        )}
        {confidence && (
          <Badge tone={confidence === "unknown" ? "warning" : "gold"}>
            {confidence === "unknown"
              ? isNe
                ? "समय अज्ञात"
                : "Time unknown"
              : isNe
                ? "अनुमानित समय"
                : "Approx. time"}
          </Badge>
        )}
        <span className="page-head-sep" aria-hidden="true">
          ·
        </span>
        <span
          className="page-head-fact page-head-fact--prov"
          title={isNe ? "गणना स्रोत" : "Calculation provenance"}
        >
          {provenance}
        </span>
      </div>
    );
  }

  return (
    <header className="page-head">
      <div className="page-head-top">
        <span className="page-head-seal" aria-hidden="true">
          <Icon size={18} strokeWidth={1.65} />
        </span>
        <div className="page-head-copy">
          <h1 className="page-head-title">{isNe ? meta.titleNe : meta.titleEn}</h1>
          <p className="page-head-desc">{desc}</p>
        </div>
        {showActions && (
          <div className="page-head-actions">
            <ChartHeaderActions
              birthData={birthData as BirthDataInput}
              isEditing={isEditing}
              showAskAi={workspace !== "consult"}
              onEditBirth={onEditBirth as () => void}
              onOpenCheena={onOpenCheena as () => void}
              onOpenConsult={workspace === "consult" ? undefined : onOpenConsult}
              onSelectChart={onSelectChart}
            />
          </div>
        )}
      </div>
      {context}
    </header>
  );
};
