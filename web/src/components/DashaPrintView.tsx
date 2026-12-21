"use client";

import React from "react";
import type { BirthDataInput } from "@/lib/types";
import type { DashaTreeRow } from "@/lib/dashaTree";

interface Props {
  rows: DashaTreeRow[];
  /** Name of the selected dasha system (Vimshottari, Yogini, Tribhagi). */
  title: string;
  birth?: BirthDataInput;
  lang: "en" | "ne";
  fmtDate: (value?: string | null, fallback?: string) => string;
  generatedOn: string;
}

/**
 * Printable dasha table, rendered into a portal while the print dialog is
 * open. Every Mahadasha and Antardasha is listed; Pratyantardashas are
 * listed under the running Mahadasha to keep the printout short.
 */
export const DashaPrintView: React.FC<Props> = ({
  rows,
  title,
  birth,
  lang,
  fmtDate,
  generatedOn,
}) => {
  const isNe = lang === "ne";
  const L = (en: string, ne: string) => (isNe ? ne : en);
  const levels = [L("Mahadasha", "महादशा"), L("Antardasha", "अन्तर्दशा"), L("Pratyantardasha", "प्रत्यन्तर्दशा")];
  const currentMd = rows.find((row) => row.isCurrent) ?? null;

  const birthLine = birth
    ? [
        birth.place_name,
        fmtDate(`${birth.year}-${String(birth.month).padStart(2, "0")}-${String(birth.day).padStart(2, "0")}`),
        `${String(birth.hour).padStart(2, "0")}:${String(birth.minute).padStart(2, "0")}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <div className="dasha-print-sheet">
      <header className="dasha-print-head">
        <div>
          <h1>{L("Dasha Table", "दशा तालिका")}</h1>
          <p className="dasha-print-sub">{title}</p>
        </div>
        <div className="dasha-print-meta">
          {birthLine && <span>{birthLine}</span>}
          <span>
            {L("Generated", "तयार पारिएको")}: {generatedOn}
          </span>
        </div>
      </header>

      <table className="dasha-print-table">
        <thead>
          <tr>
            <th>{L("Level", "स्तर")}</th>
            <th>{L("Period", "अवधि")}</th>
            <th>{L("Start", "सुरु")}</th>
            <th>{L("End", "अन्त्य")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((md) => {
            const showPds = currentMd?.key === md.key;
            return (
              <React.Fragment key={md.key}>
                <tr className="dasha-print-md">
                  <td>{levels[0]}</td>
                  <td>
                    {md.title}
                    {md.durationYears ? ` (${md.durationYears.toFixed(1)} ${L("yrs", "वर्ष")})` : ""}
                    {md.isCurrent ? ` · ${L("running", "चालु")}` : ""}
                  </td>
                  <td>{fmtDate(md.start)}</td>
                  <td>{fmtDate(md.end)}</td>
                </tr>
                {(md.subs ?? []).map((ad) => (
                  <React.Fragment key={ad.key}>
                    <tr className="dasha-print-ad">
                      <td>{levels[1]}</td>
                      <td>
                        {ad.title}
                        {ad.isCurrent ? ` · ${L("running", "चालु")}` : ""}
                      </td>
                      <td>{fmtDate(ad.start)}</td>
                      <td>{fmtDate(ad.end)}</td>
                    </tr>
                    {showPds &&
                      (ad.subs ?? []).map((pd) => (
                        <tr key={pd.key} className="dasha-print-pd">
                          <td>{levels[2]}</td>
                          <td>
                            {pd.title}
                            {pd.isCurrent ? ` · ${L("running", "चालु")}` : ""}
                          </td>
                          <td>{fmtDate(pd.start)}</td>
                          <td>{fmtDate(pd.end)}</td>
                        </tr>
                      ))}
                  </React.Fragment>
                ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      <p className="dasha-print-note">
        {currentMd
          ? L(
              "Pratyantardashas are listed for the running Mahadasha. Sookshma periods are available in the app.",
              "प्रत्यन्तर्दशाहरू हाल चलिरहेको महादशामुनि मात्र सूचीबद्ध छन्। सूक्ष्म दशाहरू एपमा हेर्न सकिन्छ।",
            )
          : L(
              "No running Mahadasha was found, so Pratyantardashas are not listed.",
              "हाल चलिरहेको महादशा भेटिएन, त्यसैले प्रत्यन्तर्दशाहरू सूचीबद्ध छैनन्।",
            )}
      </p>
    </div>
  );
};
