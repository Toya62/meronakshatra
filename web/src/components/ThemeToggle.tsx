"use client";

import React, { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

/**
 * Light and dark switch. The button stays enabled from the first paint, so a
 * visitor can change the theme while the page is still loading. The icon is
 * chosen by CSS from the document theme, which avoids a wrong icon flash.
 */
export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);

  useEffect(() => {
    const read = () =>
      document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    setTheme(read());

    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute("data-theme");
    const nextTheme = current === "dark" ? "light" : "dark";
    setTheme(nextTheme);

    document.documentElement.classList.add("theme-transitioning");
    document.documentElement.setAttribute("data-theme", nextTheme);
    try {
      localStorage.setItem("nakshatra_theme", nextTheme);
    } catch {}

    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-transitioning");
    }, 320);
  };

  const label =
    theme === "light"
      ? "Switch to dark mode"
      : theme === "dark"
        ? "Switch to light mode"
        : "Switch light or dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="btn-icon theme-toggle-btn"
      aria-label={label}
      title={label}
    >
      <Moon size={17} aria-hidden="true" className="theme-icon theme-icon-moon" />
      <Sun size={17} aria-hidden="true" className="theme-icon theme-icon-sun" />
    </button>
  );
};
