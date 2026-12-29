"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

export const LanguageToggle: React.FC = () => {
  const { lang, setLang } = useLanguage();

  return (
    <div className="lang-toggle" data-lang={lang} role="group" aria-label="Language switch">
      <span className="lang-toggle-thumb" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        title="English"
        className={`lang-toggle-btn${lang === "en" ? " is-active" : ""}`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("ne")}
        aria-pressed={lang === "ne"}
        title="नेपाली (Nepali)"
        className={`lang-toggle-btn${lang === "ne" ? " is-active" : ""}`}
      >
        NE
      </button>
    </div>
  );
};
