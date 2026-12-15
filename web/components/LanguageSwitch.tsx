"use client";

import { LOCALES, useI18n } from "@/lib/i18n";
import styles from "./LanguageSwitch.module.css";

/** Visible on every screen via SiteHeader. Kannada labels render even
 * though most Kannada message strings are still empty (falling back to
 * English) — the switch itself is always bilingual. */
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className={styles.group} role="group" aria-label={t("lang.switch")}>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          className={`${styles.item} ${option === "kn" ? styles.kannada : ""}`}
          data-active={locale === option}
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
        >
          {option === "en" ? t("lang.english") : t("lang.kannada")}
        </button>
      ))}
    </div>
  );
}
