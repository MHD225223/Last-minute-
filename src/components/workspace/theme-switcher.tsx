"use client";

import { useEffect, useState } from "react";

const themes = [
  { id: "", label: "Original" },
  { id: "soft", label: "F · Soft Bold" },
  { id: "g", label: "G · Classic Blue" },
  { id: "h", label: "H · Top Bar" },
  { id: "i", label: "I · Navy Studio" },
];
const KEY = "pathpilot.theme";

/** Temporary design-review control: compares visual templates on the real pages. */
export function ThemeSwitcher() {
  const [theme, setTheme] = useState<string | null>(null);
  useEffect(() => { setTheme(localStorage.getItem(KEY) ?? ""); }, []);
  useEffect(() => {
    if (theme === null) return;
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);
  return (
    <div className="theme-switcher" role="group" aria-label="Visual template">
      {themes.map((t) => (
        <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}
