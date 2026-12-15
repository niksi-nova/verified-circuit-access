"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useEffect, useState } from "react";
import { applyTheme, readStoredTheme, THEME_LABELS, THEMES, type Theme } from "@/lib/theme";
import styles from "./ThemeToggle.module.css";

/** Bare select — the caller supplies the visible "Theme" label (see
 * ScreenHeader) since every screen shows it inline next to the field,
 * not hidden. */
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

  return <Localized>{(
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
  )}</Localized>;
}
