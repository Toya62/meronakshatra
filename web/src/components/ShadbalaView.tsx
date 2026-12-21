"use client";

import React, { useMemo, useState } from "react";
import { ChartData, ShadbalaPlanetEntry } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { ProPreviewBanner } from "@/ui";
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

interface ShadbalaViewProps {
  chart: ChartData;
}

const TOP_LIMIT = 5;

function normalizeShadbalaRows(
  shadbala: ChartData["shadbala"],
): Array<{ name: string; entry: ShadbalaPlanetEntry }> {
  if (!shadbala) return [];
  if (Array.isArray(shadbala)) {
    return shadbala.map((entry, idx) => ({
      name: String(entry.planet ?? `Planet ${idx + 1}`),
      entry,
    }));
  }
  return Object.entries(shadbala).map(([name, entry]) => ({
    name: String(entry?.planet ?? name),
    entry: entry ?? {},
  }));
}

function fmtNum(val: unknown): string {
  if (typeof val !== "number" || Number.isNaN(val)) return "-";
  return val.toFixed(2);
}

function numOrNull(val: unknown): SortValue {
  return typeof val === "number" && !Number.isNaN(val) ? val : null;
}

interface ShadbalaRow {
  name: string;
  entry: ShadbalaPlanetEntry;
  rupas: number | null;
  required: number | null;
  isStrong: boolean | null;
  index: number;
}

const SORT_ACCESSORS: Record<string, (row: ShadbalaRow) => SortValue> = {
  planet: (row) => row.name,
  sthana: (row) => numOrNull(row.entry.sthana_bala),
  dig: (row) => numOrNull(row.entry.dig_bala),
  kala: (row) => numOrNull(row.entry.kala_bala),
  cheshta: (row) => numOrNull(row.entry.cheshta_bala),
  naisargika: (row) => numOrNull(row.entry.naisargika_bala),
  drik: (row) => numOrNull(row.entry.drik_bala),
  total: (row) => row.rupas,
  required: (row) => row.required,
  status: (row) => (row.isStrong === null ? null : row.isStrong ? 1 : 0),
};

export const ShadbalaView: React.FC<ShadbalaViewProps> = ({ chart }) => {
  const { user } = useAuth();
  const { lang, num } = useLanguage();
  const isNe = lang === "ne";
  const isPro = user?.tier === "pro";
  const allRows = normalizeShadbalaRows(chart.shadbala);
  const baseRows = useMemo(
    () => (isPro ? allRows : allRows.slice(0, 3)),
    [allRows, isPro],
  );
  const [sort, setSort] = useState<SortState | null>(null);
  const { showAll, toggle } = useTopRows(TOP_LIMIT);

  const enrichedRows: ShadbalaRow[] = useMemo(
    () =>
      baseRows.map(({ name, entry }, index) => {
        const rupas = typeof entry.total_rupas === "number" ? entry.total_rupas : null;
        const required = typeof entry.required_rupas === "number" ? entry.required_rupas : null;
        const isStrong =
          typeof entry.is_strong === "boolean"
            ? entry.is_strong
            : rupas !== null && required !== null
              ? rupas >= required
              : null;
        return { name, entry, rupas, required, isStrong, index };
      }),
    [baseRows],
  );

  const sortedRows = useMemo(
    () => sortByAccessor(enrichedRows, sort, SORT_ACCESSORS),
    [enrichedRows, sort],
  );
  const rows = showAll ? sortedRows : sortedRows.slice(0, TOP_LIMIT);
  const canLimit = baseRows.length > TOP_LIMIT;

  if (rows.length === 0) {
    return (
      <div className="card" style={{ padding: "var(--space-6)", color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
        Shadbala strength data is not available for this chart.
      </div>
    );
  }

  const countLabel = isNe
    ? `${num(sortedRows.length)} मध्ये ${num(rows.length)} देखाइएको`
    : `Showing ${rows.length} of ${sortedRows.length}`;
  const sortHint = isNe ? "क्रमबद्ध गर्न स्तम्भको नाममा थिच्नुहोस्" : "Tap a column name to sort";

  return (
    <div className="card" style={{ overflow: "hidden" }}>
      <div
        style={{
          padding: "var(--space-4) var(--space-5)",
          borderBottom: "1px solid var(--border-subtle)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "var(--space-2)",
        }}
      >
        <div>
          <h3 className="serif-section" style={{ margin: 0, fontSize: "var(--type-heading)", color: "var(--gold-vivid)" }}>
            Shadbala (Six-Fold Planetary Strength)
          </h3>
          <p style={{ margin: "2px 0 0", fontSize: "var(--type-micro)", color: "var(--text-mid)" }}>
            Sthana, Dig, Kala, Cheshta, Naisargika, and Drik Bala in Shashtiamsas and Rupas
          </p>
        </div>
        <span className="badge badge-gold">D1 · Rasi</span>
      </div>

      <div style={{ padding: "var(--space-3) var(--space-4) 0" }}>
        <TableToolsBar countLabel={countLabel} hint={sortHint}>
          {canLimit && (
            <TopRowsToggle
              showAll={showAll}
              onToggle={toggle}
              topLabel={isNe ? `शीर्ष ${num(TOP_LIMIT)} मात्र` : `Top ${TOP_LIMIT} only`}
              allLabel={isNe ? `सबै देखाउनुहोस् (${num(baseRows.length)})` : `Show all (${baseRows.length})`}
            />
          )}
        </TableToolsBar>
      </div>

      <div className="table-tools-wrap">
        <table className="table-tools-table table-tools-shadbala">
          <thead>
            <tr
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-mid)",
                fontSize: "var(--type-micro)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              <SortableHeader label="Planet" sortKey="planet" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} />
              <SortableHeader label="Sthana" sortKey="sthana" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Dig" sortKey="dig" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Kala" sortKey="kala" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Cheshta" sortKey="cheshta" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Naisargika" sortKey="naisargika" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Drik" sortKey="drik" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Total (Rupas)" sortKey="total" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Required" sortKey="required" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
              <SortableHeader label="Status" sortKey="status" sort={sort} onSort={(key) => setSort(nextSortState(sort, key))} align="right" />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, entry, rupas, required, isStrong, index }) => (
              <tr key={`${name}-${index}`}>
                <td style={{ fontWeight: 600, color: "var(--text-high)" }}>{name}</td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.sthana_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.dig_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.kala_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.cheshta_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.naisargika_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(entry.drik_bala)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", fontWeight: 700, color: "var(--text-high)" }}>
                  {fmtNum(rupas ?? entry.total_shashtiamsas)}
                </td>
                <td className="data-mono" style={{ textAlign: "right", color: "var(--text-mid)" }}>
                  {fmtNum(required)}
                </td>
                <td style={{ textAlign: "right" }}>
                  {isStrong === null ? (
                    <span style={{ color: "var(--text-low)" }}>-</span>
                  ) : isStrong ? (
                    <span className="badge badge-emerald">Strong</span>
                  ) : (
                    <span className="badge badge-amber">Weak</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isPro && allRows.length > 3 && (
        <ProPreviewBanner featureName="Shadbala" />
      )}
    </div>
  );
};
