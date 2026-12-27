"use client";

import React from "react";
import { ArrowRight, Clock, Compass, Moon, Sun } from "lucide-react";
import type { ChartData } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";
import { canonicalPlanetName } from "@/lib/dashaTree";

interface Props {
  chartData: ChartData;
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatEndDate(raw?: string): string {
  if (!raw) return "";
  const iso = raw.slice(0, 10);
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const month = MONTHS_EN[Number(parts[1]) - 1] ?? parts[1];
  return `${Number(parts[2])} ${month} ${parts[0]}`;
}

/**
 * Four-glance snapshot for the Kundali overview: Lagna, Moon, Sun and the
 * running dasha. All values come straight from the engine chart payload.
 */
export const KundaliSnapshot: React.FC<Props> = ({ chartData }) => {
  const { t, lang, num, deg } = useLanguage();
  const isNe = lang === "ne";

  const moon = chartData.planets.find((p) => p.name === "Moon");
  const sun = chartData.planets.find((p) => p.name === "Sun");
  const asc = chartData.ascendant;
  const md = chartData.dashas?.current_md;
  const ad = chartData.dashas?.current_ad;

  const signLabel = (sign?: string) =>
    sign ? (t.zodiac.signs as Record<string, string>)[sign] ?? sign : "-";
  const planetShort = (raw?: string) => {
    if (!raw) return "-";
    const key = canonicalPlanetName(raw);
    if (!isNe) return key;
    return (t.planets.names as Record<string, string>)[key] ?? key;
  };

  const cards = [
    {
      key: "lagna",
      icon: <Compass size={17} aria-hidden="true" />,
      label: isNe ? "लग्न" : "Lagna",
      value: signLabel(asc.sign),
      detail: `${deg(asc.degree_in_sign)} · ${isNe ? t.nakshatras.names[Math.max(0, t.nakshatras.names.indexOf(asc.nakshatra))] || asc.nakshatra : asc.nakshatra} ${isNe ? "पद" : "pada"} ${num(asc.pada)}`,
    },
    {
      key: "moon",
      icon: <Moon size={17} aria-hidden="true" />,
      label: isNe ? "चन्द्र राशि" : "Moon sign",
      value: signLabel(moon?.sign),
      detail: moon
        ? `${moon.nakshatra} ${isNe ? "पद" : "pada"} ${num(moon.pada)}`
        : "-",
    },
    {
      key: "sun",
      icon: <Sun size={17} aria-hidden="true" />,
      label: isNe ? "सूर्य राशि" : "Sun sign",
      value: signLabel(sun?.sign),
      detail: sun ? `${deg(sun.degree_in_sign)}${sun.dignity ? ` · ${sun.dignity}` : ""}` : "-",
    },
    {
      key: "dasha",
      icon: <Clock size={17} aria-hidden="true" />,
      label: isNe ? "हालको दशा" : "Current dasha",
      value: md ? `${planetShort(md.lord)}${ad ? ` / ${planetShort(ad.lord)}` : ""}` : "-",
      detail: md
        ? `${isNe ? "अन्त्य" : "Ends"} ${formatEndDate(md.end)}`
        : isNe ? "दशा उपलब्ध छैन" : "Dasha not available",
      href: "#dasha",
      hrefLabel: isNe ? "समयरेखा" : "Timeline",
    },
  ];

  return (
    <section
      className="snap-grid"
      aria-label={isNe ? "कुण्डली सारांश" : "Chart snapshot"}
    >
      {cards.map((card) => {
        const inner = (
          <>
            <span className="snap-icon" aria-hidden="true">
              {card.icon}
            </span>
            <span className="snap-copy">
              <span className="snap-label">{card.label}</span>
              <span className="snap-value">{card.value}</span>
              <span className="snap-detail">{card.detail}</span>
            </span>
            {card.href && (
              <span className="snap-link">
                {card.hrefLabel}
                <ArrowRight size={13} aria-hidden="true" />
              </span>
            )}
          </>
        );
        return card.href ? (
          <a key={card.key} className="snap-card snap-card-link" href={card.href}>
            {inner}
          </a>
        ) : (
          <div key={card.key} className="snap-card">
            {inner}
          </div>
        );
      })}
    </section>
  );
};
