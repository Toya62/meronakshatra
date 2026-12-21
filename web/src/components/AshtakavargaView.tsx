"use client";

import React, { useState } from "react";
import { AshtakavargaData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { Grid3X3, Layers } from "lucide-react";
import {
  nextSortState,
  SortableHeader,
  sortByAccessor,
  TableToolsBar,
  TopRowsToggle,
  useTopRows,
  type SortState,
} from "@/components/DataTableTools";

interface Props {
  ashtakavarga?: AshtakavargaData | null;
}

const ZODIAC_SIGNS = [
  "Aries",
  "Taurus",
  "Gemini",
  "Cancer",
  "Leo",
  "Virgo",
  "Libra",
  "Scorpio",
  "Sagittarius",
  "Capricorn",
  "Aquarius",
  "Pisces",
];

const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const TOP_LIMIT = 5;

interface BavRow {
  planet: string;
  points: number[];
  total: number;
}

interface KakshyaRow {
  planet: string;
  first:
    | {
        sign?: string;
        kakshyas?: Array<{ lord: string; bindus: number }>;
      }
    | undefined;
}

export const AshtakavargaView: React.FC<Props> = ({ ashtakavarga }) => {
  const { t, lang, num } = useLanguage();
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);
  const [activeTab, setActiveTab] = useState<"sav" | "bav" | "shodhita" | "kakshya">("sav");
  const [bavSort, setBavSort] = useState<SortState | null>(null);
  const [kakshyaSort, setKakshyaSort] = useState<SortState | null>(null);
  const [savByScore, setSavByScore] = useState(false);
  const bavTop = useTopRows(TOP_LIMIT);
  const shodhitaSav = ashtakavarga?.shodhita_sarvashtakavarga ?? [];
  const kakshyaMap = ashtakavarga?.kakshya ?? {};

  // Normalize SAV array (12 elements corresponding to Aries..Pisces)
  const savList: number[] = React.useMemo(() => {
    if (!ashtakavarga) return [];
    if (ashtakavarga.sarvashtakavarga && ashtakavarga.sarvashtakavarga.length === 12) {
      return ashtakavarga.sarvashtakavarga;
    }
    if (ashtakavarga.sav) {
      return ZODIAC_SIGNS.map((sign) => ashtakavarga.sav?.[sign] ?? 0);
    }
    return [];
  }, [ashtakavarga]);

  // Normalize BAV map (Planet -> 12 numbers)
  const bavMap: Record<string, number[]> = React.useMemo(() => {
    const result: Record<string, number[]> = {};
    if (!ashtakavarga) return result;
    if (ashtakavarga.bhinnashtakavarga) {
      for (const [p, vals] of Object.entries(ashtakavarga.bhinnashtakavarga)) {
        result[p] = vals;
      }
    } else if (ashtakavarga.bav) {
      for (const [p, signObj] of Object.entries(ashtakavarga.bav)) {
        result[p] = ZODIAC_SIGNS.map((s) => signObj[s] ?? 0);
      }
    }
    return result;
  }, [ashtakavarga]);

  if (!ashtakavarga) {
    return null;
  }

  const grandTotal = ashtakavarga.grand_total || savList.reduce((acc, v) => acc + v, 0);
  const signLabel = (sign: string) =>
    isNe ? t.zodiac.signs[sign as keyof typeof t.zodiac.signs] || sign : sign;
  const planetLabel = (planet: string) =>
    isNe ? t.planets.names[planet as keyof typeof t.planets.names] || planet : planet;

  const getStrengthBadge = (score: number) => {
    // Long labels ("Moderate Strength (25–29)") must wrap inside the
    // narrow grid cells instead of clipping at the card edge.
    const wrap = { whiteSpace: "normal" as const, textAlign: "center" as const, lineHeight: 1.35 };
    if (score >= 30) {
      return (
        <span className="badge badge-emerald" style={{ fontSize: "var(--type-micro)", ...wrap }}>
          {t.ashtakavarga.strengthHigh}
        </span>
      );
    }
    if (score >= 25) {
      return (
        <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)", ...wrap }}>
          {t.ashtakavarga.strengthMedium}
        </span>
      );
    }
    return (
      <span className="badge badge-rose" style={{ fontSize: "var(--type-micro)", ...wrap }}>
        {t.ashtakavarga.strengthLow}
      </span>
    );
  };

  // ── SAV / Shodhita sign ordering ─────────────────────────────────────────
  const savSigns = ZODIAC_SIGNS.map((sign, idx) => ({ sign, score: savList[idx] ?? 0, idx }));
  const orderedSav = savByScore
    ? [...savSigns].sort((a, b) => b.score - a.score || a.idx - b.idx)
    : savSigns;
  const shodhitaSigns = ZODIAC_SIGNS.map((sign, idx) => ({ sign, score: shodhitaSav[idx] ?? 0, idx }));
  const orderedShodhita = savByScore
    ? [...shodhitaSigns].sort((a, b) => b.score - a.score || a.idx - b.idx)
    : shodhitaSigns;

  // ── BAV table: sorting + compact rows ────────────────────────────────────
  const bavRows: BavRow[] = PLANETS.map((planet) => {
    const points = bavMap[planet] || [];
    return { planet, points, total: points.reduce((acc, v) => acc + v, 0) };
  });
  const bavAccessors: Record<string, (row: BavRow) => string | number> = {
    planet: (row) => planetLabel(row.planet),
    total: (row) => row.total,
  };
  const activeBavSort: SortState | null =
    bavSort ?? (!bavTop.showAll ? { key: "total", dir: "desc" } : null);
  const sortedBav = sortByAccessor(bavRows, activeBavSort, bavAccessors);
  const visibleBav = bavTop.showAll ? sortedBav : sortedBav.slice(0, TOP_LIMIT);

  // ── Kakshya table: sort by planet or sign ────────────────────────────────
  const kakshyaRows: KakshyaRow[] = Object.entries(kakshyaMap)
    .map(([planet, entries]) => ({
      planet,
      first: Array.isArray(entries) ? entries[0] : undefined,
    }))
    .filter((row) => row.first);
  const sortedKakshya = sortByAccessor(kakshyaRows, kakshyaSort, {
    planet: (row) => planetLabel(row.planet),
    sign: (row) => (row.first?.sign ? signLabel(row.first.sign) : ""),
  });

  const sortHint = L("Tap a column name to sort", "क्रमबद्ध गर्न स्तम्भको नाममा थिच्नुहोस्");
  const countText = (shown: number, total: number) =>
    L(`Showing ${shown} of ${total}`, `${num(total)} मध्ये ${num(shown)} देखाइएको`);
  const signSortToggle = (
    <button
      type="button"
      className={`chip${savByScore ? " active" : ""}`}
      aria-pressed={savByScore}
      onClick={() => setSavByScore((v) => !v)}
    >
      {savByScore ? L("Zodiac order", "राशि क्रम") : L("Highest score first", "उच्च अंक पहिले")}
    </button>
  );

  return (
    <div className="card" style={{ padding: "var(--space-5)" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "var(--space-3)",
          marginBottom: "var(--space-4)",
        }}
      >
        <div>
          <h3
            style={{
              fontSize: "var(--type-heading)",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              color: "var(--text-high)",
            }}
          >
            <Grid3X3 size={18} color="var(--gold-vivid)" aria-hidden="true" />
            {t.ashtakavarga.title}
          </h3>
          <p style={{ fontSize: "var(--type-micro)", color: "var(--text-mid)", marginTop: "2px" }}>
            {t.ashtakavarga.subtitle}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setActiveTab("sav")}
            className={`chip${activeTab === "sav" ? " active" : ""}`}
            aria-pressed={activeTab === "sav"}
          >
            <Grid3X3 size={13} aria-hidden="true" />
            {t.ashtakavarga.sarvashtakavarga}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bav")}
            className={`chip${activeTab === "bav" ? " active" : ""}`}
            aria-pressed={activeTab === "bav"}
          >
            <Layers size={13} aria-hidden="true" />
            {t.ashtakavarga.bhinnashtakavarga}
          </button>
          {shodhitaSav.length === 12 && (
            <button
              type="button"
              onClick={() => setActiveTab("shodhita")}
              className={`chip${activeTab === "shodhita" ? " active" : ""}`}
              aria-pressed={activeTab === "shodhita"}
            >
              {lang === "ne" ? "शोधित" : "Shodhita"}
            </button>
          )}
          {Object.keys(kakshyaMap).length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab("kakshya")}
              className={`chip${activeTab === "kakshya" ? " active" : ""}`}
              aria-pressed={activeTab === "kakshya"}
            >
              {lang === "ne" ? "कक्ष्या" : "Kakshya"}
            </button>
          )}
          <span className="badge badge-gold" style={{ fontSize: "var(--type-micro)", marginLeft: "var(--space-1)" }}>
            {t.ashtakavarga.total}: {num(grandTotal)}
          </span>
          {/* Ashtakavarga is defined on the birth (D1) chart only. */}
          <span
            className="badge badge-cyan"
            style={{ fontSize: "var(--type-micro)", marginLeft: "var(--space-1)" }}
            title="Ashtakavarga is calculated on the birth (D1 Rasi) chart"
          >
            D1 · Rasi
          </span>
        </div>
      </div>

      {/* Tab 1: Sarvashtakavarga Grid (12 Signs) */}
      {activeTab === "sav" && (
        <>
          <TableToolsBar countLabel={L("Sort signs by bindus", "राशिहरू बिन्दु अनुसार क्रमबद्ध गर्नुहोस्")}>
            {signSortToggle}
          </TableToolsBar>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 150px), 1fr))",
              gap: "var(--space-3)",
            }}
          >
            {orderedSav.map(({ sign, score }) => (
              <div
                key={sign}
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "var(--space-3)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-1)",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", fontWeight: 600 }}>
                  {signLabel(sign)}
                </div>
                <div
                  style={{
                    fontSize: "1.45rem",
                    fontWeight: 700,
                    fontFamily: "var(--font-mono)",
                    color: score >= 30 ? "var(--emerald)" : score >= 25 ? "var(--gold-bright)" : "var(--rose)",
                  }}
                >
                  {num(score)}
                </div>
                <div style={{ marginTop: "auto" }}>
                  {getStrengthBadge(score)}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Tab 2: Bhinnashtakavarga Matrix Table */}
      {activeTab === "bav" && (
        <>
          <TableToolsBar countLabel={countText(visibleBav.length, bavRows.length)} hint={sortHint}>
            <TopRowsToggle
              showAll={bavTop.showAll}
              onToggle={bavTop.toggle}
              topLabel={L(`Top ${TOP_LIMIT} only`, `शीर्ष ${num(TOP_LIMIT)} मात्र`)}
              allLabel={L(`Show all (${bavRows.length})`, `सबै देखाउनुहोस् (${num(bavRows.length)})`)}
            />
          </TableToolsBar>
          <div className="table-tools-wrap ashtakavarga-bav-wrap">
            <table className="table-tools-table table-tools-compact ashtakavarga-bav-table" aria-label={t.ashtakavarga.bhinnashtakavarga}>
              <thead>
                <tr style={{ color: "var(--text-mid)" }}>
                  <SortableHeader
                    label={t.transits.tablePlanet}
                    sortKey="planet"
                    sort={activeBavSort}
                    onSort={(key) => setBavSort(nextSortState(activeBavSort, key))}
                    align="left"
                  />
                  {ZODIAC_SIGNS.map((sign) => (
                    <th key={sign} scope="col" style={{ padding: "var(--space-2)" }}>
                      {signLabel(sign).slice(0, 3)}
                    </th>
                  ))}
                  <SortableHeader
                    label={t.ashtakavarga.total}
                    sortKey="total"
                    sort={activeBavSort}
                    onSort={(key) => setBavSort(nextSortState(activeBavSort, key))}
                    align="center"
                    className="bav-total-col"
                  />
                </tr>
              </thead>
              <tbody>
                {visibleBav.map(({ planet, points, total }, pIdx) => (
                  <tr
                    key={planet}
                    style={{
                      background: pIdx % 2 === 0 ? "transparent" : "var(--bg-subtle)",
                    }}
                  >
                    <td style={{ padding: "var(--space-2)", textAlign: "left", fontWeight: 600, color: "var(--text-high)" }}>
                      {planetLabel(planet)}
                    </td>
                    {ZODIAC_SIGNS.map((_, sIdx) => {
                      const bindu = points[sIdx] ?? 0;
                      return (
                        <td
                          key={sIdx}
                          style={{
                            padding: "var(--space-2)",
                            fontFamily: "var(--font-mono)",
                            color: bindu >= 4 ? "var(--emerald)" : "var(--rose)",
                            fontWeight: bindu >= 5 ? 700 : 400,
                          }}
                        >
                          {num(bindu)}
                        </td>
                      );
                    })}
                    <td style={{ padding: "var(--space-2)", fontWeight: 700, color: "var(--gold-bright)", fontFamily: "var(--font-mono)" }}>
                      {num(total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 700, background: "var(--gold-dim)" }}>
                  <td style={{ padding: "var(--space-2)", textAlign: "left", color: "var(--gold-bright)" }}>
                    {t.ashtakavarga.sarvashtakavarga}
                  </td>
                  {ZODIAC_SIGNS.map((_, sIdx) => {
                    const sav = savList[sIdx] ?? 0;
                    return (
                      <td
                        key={sIdx}
                        style={{
                          padding: "var(--space-2)",
                          fontFamily: "var(--font-mono)",
                          color: sav >= 30 ? "var(--emerald)" : sav >= 25 ? "var(--gold-bright)" : "var(--rose)",
                        }}
                      >
                        {num(sav)}
                      </td>
                    );
                  })}
                  <td style={{ padding: "var(--space-2)", color: "var(--gold-bright)", fontFamily: "var(--font-mono)" }}>
                    {num(grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {/* Tab 3: Shodhita Sarvashtakavarga */}
      {activeTab === "shodhita" && shodhitaSav.length === 12 && (
        <>
          <TableToolsBar countLabel={L("Sort signs by bindus", "राशिहरू बिन्दु अनुसार क्रमबद्ध गर्नुहोस्")}>
            {signSortToggle}
          </TableToolsBar>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 150px), 1fr))",
              gap: "var(--space-3)",
            }}
          >
            {orderedShodhita.map(({ sign, score }) => (
              <div
                key={sign}
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "var(--space-3)",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "var(--type-label)", color: "var(--text-mid)", fontWeight: 600 }}>
                  {signLabel(sign)}
                </div>
                <div className="data-mono" style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--accent)", marginTop: "4px" }}>
                  {num(score)}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Tab 4: Natal Kakshya */}
      {activeTab === "kakshya" && Object.keys(kakshyaMap).length > 0 && (
        <>
          <TableToolsBar countLabel={countText(sortedKakshya.length, sortedKakshya.length)} hint={sortHint} />
          <div className="data-table-wrap table-tools-wrap">
            <table className="data-table table-tools-table is-compact" aria-label={L("Natal Kakshya", "जन्म कक्ष्या")}>
              <thead>
                <tr>
                  <SortableHeader
                    label={t.transits.tablePlanet}
                    sortKey="planet"
                    sort={kakshyaSort}
                    onSort={(key) => setKakshyaSort((prev) => nextSortState(prev, key))}
                  />
                  <SortableHeader
                    label={lang === "ne" ? "राशि" : "Sign"}
                    sortKey="sign"
                    sort={kakshyaSort}
                    onSort={(key) => setKakshyaSort((prev) => nextSortState(prev, key))}
                  />
                  <th scope="col">{lang === "ne" ? "कक्ष्या स्वामी (बिन्दु)" : "Kakshya Lords (Bindus)"}</th>
                </tr>
              </thead>
              <tbody>
                {sortedKakshya.map(({ planet, first }) => (
                  <tr key={planet}>
                    <td style={{ fontWeight: 600, color: "var(--text-high)" }}>{planetLabel(planet)}</td>
                    <td>{signLabel(first?.sign ?? "")}</td>
                    <td className="data-mono">
                      {Array.isArray(first?.kakshyas)
                        ? first.kakshyas.map((k) => `${k.lord.slice(0, 2)}:${num(k.bindus)}`).join(" · ")
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
