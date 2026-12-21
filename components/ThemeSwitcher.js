"use client";

import { useEffect, useState } from "react";

const THEMES = [
  { id: "light-pink", label: "Pink", dot: "#f4a6c2" },
  { id: "light-blue", label: "Blue", dot: "#8ec5fc" },
  { id: "dark-navy", label: "Navy", dot: "#1b3668" },
  { id: "dark-burgundy", label: "Burgundy", dot: "#5c1d33" },
];

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState("light-pink");

  useEffect(() => {
    const saved = window.localStorage.getItem("niigemdy-theme");
    if (saved && THEMES.some((t) => t.id === saved)) {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    }
  }, []);

  function selectTheme(id) {
    setTheme(id);
    window.localStorage.setItem("niigemdy-theme", id);
    document.documentElement.setAttribute("data-theme", id);
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--accent)",
      }}
      aria-label="Theme switcher"
    >
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTheme(t.id)}
            title={t.label}
            className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
            style={{
              background: active ? "var(--accent-soft)" : "transparent",
              color: "var(--text)",
              border: active ? "1px solid var(--accent)" : "1px solid transparent",
            }}
          >
            <span
              className="h-3 w-3 rounded-full"
              style={{ background: t.dot, boxShadow: "0 0 0 1px var(--accent)" }}
            />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
