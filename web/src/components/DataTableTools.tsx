"use client";

import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export type SortDir = "asc" | "desc";

export interface SortState {
  key: string;
  dir: SortDir;
}

export type SortValue = string | number | null | undefined;

/** Clicking a new column sorts ascending; clicking the active column flips it. */
export function nextSortState(current: SortState | null, key: string): SortState {
  if (current && current.key === key) {
    return { key, dir: current.dir === "asc" ? "desc" : "asc" };
  }
  return { key, dir: "asc" };
}

function isMissing(value: SortValue): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (typeof value === "number" && Number.isNaN(value))
  );
}

/**
 * Sort rows by one column without mutating the input. Missing values always
 * stay at the end, and equal values keep their original order.
 */
export function sortByAccessor<T>(
  rows: readonly T[],
  sort: SortState | null,
  accessors: Record<string, (row: T) => SortValue>,
): T[] {
  if (!sort) return [...rows];
  const get = accessors[sort.key];
  if (!get) return [...rows];
  const factor = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: get(row) }))
    .sort((a, b) => {
      const aMissing = isMissing(a.value);
      const bMissing = isMissing(b.value);
      if (aMissing && bMissing) return a.index - b.index;
      if (aMissing) return 1;
      if (bMissing) return -1;
      let cmp: number;
      if (typeof a.value === "number" && typeof b.value === "number") {
        cmp = a.value - b.value;
      } else {
        cmp = String(a.value).localeCompare(String(b.value), undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }
      if (cmp !== 0) return cmp * factor;
      return a.index - b.index;
    })
    .map((item) => item.row);
}

/** Track a narrow viewport. Starts false so the first render is deterministic. */
export function useIsNarrow(breakpoint = 720): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [breakpoint]);
  return narrow;
}

/**
 * "Top rows only" state for long tables. Narrow screens start with the
 * compact view; the reader can always switch to all rows.
 */
export function useTopRows(
  limit = 5,
  breakpoint = 720,
): { showAll: boolean; toggle: () => void; limit: number } {
  const narrow = useIsNarrow(breakpoint);
  const [choice, setChoice] = useState<boolean | null>(null);
  const showAll = choice ?? !narrow;
  return { showAll, toggle: () => setChoice(!showAll), limit };
}

interface SortableHeaderProps {
  label: React.ReactNode;
  sortKey: string;
  sort: SortState | null;
  onSort: (key: string) => void;
  align?: "left" | "right" | "center";
  title?: string;
  className?: string;
}

/** A table header cell whose label is a button that sorts the column. */
export const SortableHeader: React.FC<SortableHeaderProps> = ({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
  title,
  className,
}) => {
  const active = sort?.key === sortKey;
  const ariaSort = active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none";
  const justify = align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start";
  return (
    <th scope="col" aria-sort={ariaSort} className={className}>
      <button
        type="button"
        className={`table-sort-btn${active ? " is-active" : ""}`}
        style={{ justifyContent: justify }}
        onClick={() => onSort(sortKey)}
        title={title}
      >
        <span>{label}</span>
        {active ? (
          sort!.dir === "asc" ? (
            <ArrowUp size={11} aria-hidden="true" />
          ) : (
            <ArrowDown size={11} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown size={11} aria-hidden="true" className="table-sort-idle" />
        )}
      </button>
    </th>
  );
};

interface TopRowsToggleProps {
  showAll: boolean;
  onToggle: () => void;
  /** Label that switches to the compact view, e.g. "Top 5 only". */
  topLabel: string;
  /** Label that expands to every row, e.g. "Show all (12)". */
  allLabel: string;
}

/** Chip that switches a table between its compact and full row count. */
export const TopRowsToggle: React.FC<TopRowsToggleProps> = ({
  showAll,
  onToggle,
  topLabel,
  allLabel,
}) => (
  <button
    type="button"
    className="chip table-rows-toggle"
    onClick={onToggle}
    aria-pressed={!showAll}
  >
    {showAll ? topLabel : allLabel}
  </button>
);

interface TableToolsBarProps {
  countLabel: string;
  hint?: string;
  children?: React.ReactNode;
}

/** Small bar above a data table with a row count and optional tools. */
export const TableToolsBar: React.FC<TableToolsBarProps> = ({ countLabel, hint, children }) => (
  <div className="table-tools-bar">
    <span className="table-tools-count">
      {countLabel}
      {hint ? <span className="table-tools-hint"> · {hint}</span> : null}
    </span>
    {children}
  </div>
);
