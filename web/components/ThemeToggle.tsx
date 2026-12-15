"use client";

import { useEffect, useState } from "react";
import { applyTheme, readStoredTheme, THEME_LABELS, THEMES, type Theme } from "@/lib/theme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("braille-press");

  useEffect(() => {
    // localStorage is browser-only; sync once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(readStoredTheme());
  }, []);

  function select(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <label className={styles.toggle}>
      <span className="visually-hidden">Theme</span>
      <select
        className={styles.select}
        value={theme}
        onChange={(event) => select(event.target.value as Theme)}
      >
        {THEMES.map((option) => (
          <option key={option} value={option}>
            {THEME_LABELS[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
