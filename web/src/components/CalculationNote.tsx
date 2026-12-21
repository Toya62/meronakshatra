"use client";

import React from "react";
import { Info } from "lucide-react";
import type { BirthDataInput } from "@/lib/types";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  birth?: BirthDataInput | null;
  /** Show the note open on first render. */
  defaultOpen?: boolean;
}

function ayanamsaLabel(value?: string): { en: string; ne: string } {
  const raw = (value || "lahiri").toLowerCase();
  if (raw.includes("lahiri")) {
    return raw.includes("jhora")
      ? { en: "JHora Lahiri (Chitrapaksha)", ne: "झोरा लहिरी (चित्रपक्ष)" }
      : { en: "Lahiri (Chitrapaksha)", ne: "लहिरी (चित्रपक्ष)" };
  }
  if (raw.includes("raman")) return { en: "B. V. Raman", ne: "बी. वी. रमन" };
  if (raw.includes("krishnamurti") || raw === "kp") {
    return { en: "KP (Krishnamurti)", ne: "केपी (कृष्णमूर्ति)" };
  }
  const pretty = raw
    .replace(/^jhora_/, "JHora ")
    .replace(/_/g, " ")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return { en: pretty, ne: pretty };
}

function houseSystemLabel(value?: string): { en: string; ne: string } {
  const raw = (value || "Whole Sign").replace(/_/g, " ");
  if (raw.toLowerCase().includes("whole")) return { en: "Whole Sign", ne: "पूर्ण राशि" };
  if (raw.toLowerCase().includes("equal")) return { en: "Equal House", ne: "समान भाव" };
  if (raw.toLowerCase().includes("placidus")) return { en: "Placidus (KP)", ne: "प्लासिडस (केपी)" };
  return { en: raw, ne: raw };
}

/**
 * Small trust note that tells the reader which ayanamsa, house system and
 * ephemeris produced the numbers on the page.
 */
export const CalculationNote: React.FC<Props> = ({ birth, defaultOpen = false }) => {
  const { lang } = useLanguage();
  const isNe = lang === "ne";
  const ayan = ayanamsaLabel(birth?.ayanamsa);
  const house = houseSystemLabel(birth?.house_system);

  return (
    <details className="card calc-note" open={defaultOpen || undefined}>
      <summary>
        <Info size={13} aria-hidden="true" />
        <span>{isNe ? "यो गणना कसरी भयो?" : "How this is calculated"}</span>
      </summary>
      <ul>
        <li>
          <strong>{isNe ? "अयनांश" : "Ayanamsa"}:</strong> {isNe ? ayan.ne : ayan.en}
        </li>
        <li>
          <strong>{isNe ? "भाव प्रणाली" : "House system"}:</strong> {isNe ? house.ne : house.en}
        </li>
        <li>
          <strong>{isNe ? "ग्रह गणना" : "Ephemeris"}:</strong>{" "}
          {isNe ? "स्विस एफेमेरिस (pyswisseph)" : "Swiss Ephemeris (pyswisseph)"}
        </li>
        <li>
          {isNe
            ? "ग्रह, भाव, दशा र गोचर सबै जन्म विवरणबाट गणना गरिन्छ। तिथि, नक्षत्र र योगको आधार दिइएको मिति र स्थान हो।"
            : "Planets, houses, dashas and transits are calculated from the birth details. Tithi, Nakshatra and Yoga are calculated for the given date and place."}
        </li>
      </ul>
    </details>
  );
};
