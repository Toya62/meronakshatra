"use client";

import React, { useState } from "react";
import { ChartData, KpPlanetEntry, KpCuspEntry } from "@/lib/types";
import { Eyebrow, ProPreviewBanner } from "@/ui";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  nextSortState,
  SortableHeader,
  sortByAccessor,
  TableToolsBar,
  TopRowsToggle,
  useTopRows,
  type SortState,
  type SortValue,
} from "@/components/DataTableTools";

interface KpViewProps {
  chart: ChartData;
}

const TOP_LIMIT = 5;

function toArray<T extends Record<string, unknown>>(
  input: T[] | Record<string, T> | undefined,
  keyField: string,
): T[] {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  return Object.entries(input).map(([k, v]) => ({
    ...v,
    [keyField]: (v as Record<string, unknown>)[keyField] ?? k,
  }));
}

function numOrNull(val: unknown): SortValue {
  return typeof val === "number" && !Number.isNaN(val) ? val : null;
}

interface Indexed<T> {
  row: T;
  index: number;
}

interface SignificatorRow {
  planet: string;
  houses: number[];
  label: string;
}

const PLANET_ACCESSORS: Record<string, (item: Indexed<KpPlanetEntry>) => SortValue> = {
  planet: ({ row }) => String(row.planet ?? ""),
  sign: ({ row }) => String(row.sign ?? ""),
  sign_lord: ({ row }) => String(row.sign_lord ?? ""),
  nakshatra: ({ row }) => String(row.nakshatra ?? ""),
  star_lord: ({ row }) => String(row.star_lord ?? row.nakshatra_lord ?? ""),
  sub_lord: ({ row }) => String(row.sub_lord ?? ""),
};

const CUSP_ACCESSORS: Record<string, (item: Indexed<KpCuspEntry>) => SortValue> = {
  house: ({ row }) => numOrNull(row.house),
  sign: ({ row }) => String(row.sign ?? ""),
  sign_lord: ({ row }) => String(row.sign_lord ?? ""),
  star_lord: ({ row }) => String(row.star_lord ?? row.nakshatra_lord ?? ""),
  sub_lord: ({ row }) => String(row.sub_lord ?? ""),
};

const SIGNIFICATOR_ACCESSORS: Record<string, (row: SignificatorRow) => SortValue> = {
  planet: (row) => row.planet,
  houses: (row) => row.label,
};

export const KpView: React.FC<KpViewProps> = ({ chart }) => {
  const { user } = useAuth();
  const { lang, num } = useLanguage();
  const isNe = lang === "ne";
  const isPro = user?.tier === "pro";
  const kp = chart.kp;
  const rawPlanets = (kp?.planets ?? kp?.designations) as
    | KpPlanetEntry[]
    | Record<string, KpPlanetEntry>
    | undefined;
  const allPlanetRows = toArray<KpPlanetEntry>(rawPlanets, "planet");
  const basePlanetRows = isPro ? allPlanetRows : allPlanetRows.slice(0, 3);
  const allCuspRows = toArray<KpCuspEntry>(kp?.cusps, "house");
  const baseCuspRows = isPro ? allCuspRows : allCuspRows.slice(0, 3);
  const significators = (kp?.significators ?? {}) as Record<string, number[]>;
  const cuspSubLords = (kp?.cusp_sub_lords ?? {}) as Record<string, string>;
  const sigRows: SignificatorRow[] = Object.entries(significators).map(([planet, houses]) => {
    const list = Array.isArray(houses) ? houses : [];
    return { planet, houses: list, label: list.length > 0 ? list.map((h) => `H${h}`).join(", ") : "-" };
  });
  const baseSigRows = isPro ? sigRows : sigRows.slice(0, 3);

  const [planetSort, setPlanetSort] = useState<SortState | null>(null);
  const [cuspSort, setCuspSort] = useState<SortState | null>(null);
  const [sigSort, setSigSort] = useState<SortState | null>(null);
  const planetTop = useTopRows(TOP_LIMIT);
  const cuspTop = useTopRows(TOP_LIMIT);
  const sigTop = useTopRows(TOP_LIMIT);

  const indexedPlanets = basePlanetRows.map((row, index) => ({ row, index }));
  const sortedPlanets = sortByAccessor(indexedPlanets, planetSort, PLANET_ACCESSORS);
  const planetRows = planetTop.showAll ? sortedPlanets : sortedPlanets.slice(0, TOP_LIMIT);

  const indexedCusps = baseCuspRows.map((row, index) => ({ row, index }));
  const sortedCusps = sortByAccessor(indexedCusps, cuspSort, CUSP_ACCESSORS);
  const cuspRows = cuspTop.showAll ? sortedCusps : sortedCusps.slice(0, TOP_LIMIT);

  const sortedSigs = sortByAccessor(baseSigRows, sigSort, SIGNIFICATOR_ACCESSORS);
  const visibleSigs = sigTop.showAll ? sortedSigs : sortedSigs.slice(0, TOP_LIMIT);

  if (!kp || (planetRows.length === 0 && cuspRows.length === 0)) {
    return (
      <div className="card" style={{ padding: "var(--space-6)", color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
        Krishnamurti Paddhati (KP) sub-lord data is not available for this chart.
      </div>
    );
  }

  const countText = (shown: number, total: number) =>
    isNe
      ? `${num(total)} मध्ये ${num(shown)} देखाइएको`
      : `Showing ${shown} of ${total}`;
  const sortHint = isNe ? "क्रमबद्ध गर्न स्तम्भको नाममा थिच्नुहोस्" : "Tap a column name to sort";
  const topLabel = isNe ? `शीर्ष ${num(TOP_LIMIT)} मात्र` : `Top ${TOP_LIMIT} only`;
  const allLabel = (total: number) =>
    isNe ? `सबै देखाउनुहोस् (${num(total)})` : `Show all (${total})`;
  const onPlanetSort = (key: string) => setPlanetSort((prev) => nextSortState(prev, key));
  const onCuspSort = (key: string) => setCuspSort((prev) => nextSortState(prev, key));
  const onSigSort = (key: string) => setSigSort((prev) => nextSortState(prev, key));

  return (
    <div className="view-stack">
      {planetRows.length > 0 && (
        <div className="card" style={{ overflow: "hidden" }}>
          <div className="view-header" style={{ padding: "var(--space-4) var(--space-5)" }}>
            <Eyebrow>Krishnamurti Paddhati</Eyebrow>
            <h3 className="serif-section view-title" style={{ marginTop: "4px" }}>
              KP Planetary Sub-Lords
            </h3>
            <p className="view-subtitle">
              Sign Lord, Nakshatra Star Lord, and Sub-Lord for each planet
              {kp.house_system ? ` · ${String(kp.house_system)} cusps` : ""}
            </p>
          </div>
          <div style={{ padding: "var(--space-3) var(--space-5) 0" }}>
            <TableToolsBar countLabel={countText(planetRows.length, basePlanetRows.length)} hint={sortHint}>
              {basePlanetRows.length > TOP_LIMIT && (
                <TopRowsToggle
                  showAll={planetTop.showAll}
                  onToggle={planetTop.toggle}
                  topLabel={topLabel}
                  allLabel={allLabel(basePlanetRows.length)}
                />
              )}
            </TableToolsBar>
          </div>
          <div className="data-table-wrap table-tools-wrap">
            <table className="data-table table-tools-table table-tools-kp-planets" aria-label="KP planetary sub-lords">
              <thead>
                <tr>
                  <SortableHeader label="Planet" sortKey="planet" sort={planetSort} onSort={onPlanetSort} />
                  <SortableHeader label="Sign" sortKey="sign" sort={planetSort} onSort={onPlanetSort} />
                  <SortableHeader label="Sign Lord" sortKey="sign_lord" sort={planetSort} onSort={onPlanetSort} />
                  <SortableHeader label="Nakshatra" sortKey="nakshatra" sort={planetSort} onSort={onPlanetSort} />
                  <SortableHeader label="Star Lord" sortKey="star_lord" sort={planetSort} onSort={onPlanetSort} />
                  <SortableHeader label="Sub Lord" sortKey="sub_lord" sort={planetSort} onSort={onPlanetSort} />
                </tr>
              </thead>
              <tbody>
                {planetRows.map(({ row, index }) => (
                  <tr key={`${String(row.planet ?? index)}-${index}`}>
                    <td style={{ fontWeight: 600, color: "var(--text-high)" }}>{row.planet ?? "-"}</td>
                    <td>{row.sign ?? "-"}</td>
                    <td>{row.sign_lord ?? "-"}</td>
                    <td>{row.nakshatra ?? "-"}</td>
                    <td style={{ color: "var(--text-high)" }}>{String(row.star_lord ?? row.nakshatra_lord ?? "-")}</td>
                    <td style={{ fontWeight: 700, color: "var(--accent)" }}>{row.sub_lord ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cuspRows.length > 0 && (
        <div className="card" style={{ overflow: "hidden" }}>
          <div className="view-header" style={{ padding: "var(--space-4) var(--space-5)" }}>
            <Eyebrow>Placidus Cusps</Eyebrow>
            <h3 className="serif-section view-title" style={{ marginTop: "4px" }}>
              KP House Cusps
            </h3>
            <p className="view-subtitle">
              Placidus/KP cusp degrees with Sign, Star, and Sub-Lords
            </p>
          </div>
          <div style={{ padding: "var(--space-3) var(--space-5) 0" }}>
            <TableToolsBar countLabel={countText(cuspRows.length, baseCuspRows.length)} hint={sortHint}>
              {baseCuspRows.length > TOP_LIMIT && (
                <TopRowsToggle
                  showAll={cuspTop.showAll}
                  onToggle={cuspTop.toggle}
                  topLabel={topLabel}
                  allLabel={allLabel(baseCuspRows.length)}
                />
              )}
            </TableToolsBar>
          </div>
          <div className="data-table-wrap table-tools-wrap">
            <table className="data-table table-tools-table table-tools-kp-cusps" aria-label="KP house cusps">
              <thead>
                <tr>
                  <SortableHeader label="House" sortKey="house" sort={cuspSort} onSort={onCuspSort} />
                  <SortableHeader label="Sign" sortKey="sign" sort={cuspSort} onSort={onCuspSort} />
                  <SortableHeader label="Sign Lord" sortKey="sign_lord" sort={cuspSort} onSort={onCuspSort} />
                  <SortableHeader label="Star Lord" sortKey="star_lord" sort={cuspSort} onSort={onCuspSort} />
                  <SortableHeader label="Sub Lord" sortKey="sub_lord" sort={cuspSort} onSort={onCuspSort} />
                </tr>
              </thead>
              <tbody>
                {cuspRows.map(({ row, index }) => (
                  <tr key={`${String(row.house ?? index)}-${index}`}>
                    <td className="data-mono" style={{ fontWeight: 600, color: "var(--text-high)" }}>
                      {row.house ?? index + 1}
                    </td>
                    <td>{row.sign ?? "-"}</td>
                    <td>{row.sign_lord ?? "-"}</td>
                    <td style={{ color: "var(--text-high)" }}>{String(row.star_lord ?? row.nakshatra_lord ?? "-")}</td>
                    <td style={{ fontWeight: 700, color: "var(--accent)" }}>
                      {row.sub_lord ?? cuspSubLords[String(row.house ?? index + 1)] ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {baseSigRows.length > 0 && (
        <div className="card" style={{ overflow: "hidden" }}>
          <div className="view-header" style={{ padding: "var(--space-4) var(--space-5)" }}>
            <Eyebrow>House Significators</Eyebrow>
            <h3 className="serif-section view-title" style={{ marginTop: "4px" }}>
              KP Planetary Significators
            </h3>
            <p className="view-subtitle">
              Houses signified by each graha via occupancy, ownership, and star-lordship
            </p>
          </div>
          <div style={{ padding: "var(--space-3) var(--space-5) 0" }}>
            <TableToolsBar countLabel={countText(visibleSigs.length, baseSigRows.length)} hint={sortHint}>
              {baseSigRows.length > TOP_LIMIT && (
                <TopRowsToggle
                  showAll={sigTop.showAll}
                  onToggle={sigTop.toggle}
                  topLabel={topLabel}
                  allLabel={allLabel(baseSigRows.length)}
                />
              )}
            </TableToolsBar>
          </div>
          <div className="data-table-wrap table-tools-wrap">
            <table className="data-table table-tools-table is-compact" aria-label="KP planetary significators">
              <thead>
                <tr>
                  <SortableHeader label="Planet" sortKey="planet" sort={sigSort} onSort={onSigSort} />
                  <SortableHeader label="Signified Houses" sortKey="houses" sort={sigSort} onSort={onSigSort} />
                </tr>
              </thead>
              <tbody>
                {visibleSigs.map((row, index) => (
                  <tr key={`${row.planet}-${index}`}>
                    <td style={{ fontWeight: 600, color: "var(--text-high)" }}>{row.planet}</td>
                    <td className="data-mono">{row.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!isPro && (
            <ProPreviewBanner featureName="KP Significators & Cusps" />
          )}
        </div>
      )}
    </div>
  );
};
