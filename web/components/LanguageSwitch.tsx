"use client";

import { LOCALES, useI18n } from "@/lib/i18n";
import styles from "./LanguageSwitch.module.css";

/** The language switch remains bilingual in both languages. */
export function LanguageSwitch() {
  const { locale, setLocale, t, translating, translationError } = useI18n();
  return (
    <div className={styles.field}>
      <div className={styles.group} role="group" aria-label={t("lang.switch")}>
        {LOCALES.map((option) => (
          <button key={option} type="button"
            className={`${styles.item} ${option === "kn" ? styles.kannada : ""}`}
            data-active={locale === option} aria-pressed={locale === option}
            onClick={() => setLocale(option)}>
            {option === "en" ? t("lang.english") : t("lang.kannada")}
          </button>
        ))}
      </div>
      {locale === "kn" && translating && <p className={styles.note} role="status">ಕನ್ನಡ ಅನುವಾದ ಲೋಡ್ ಆಗುತ್ತಿದೆ…</p>}
      {locale === "kn" && translationError && <p className={styles.note} role="status">ಕೆಲವು ವಿಷಯಗಳ ಕನ್ನಡ ಅನುವಾದ ಲಭ್ಯವಿಲ್ಲ; ಮೂಲ ಇಂಗ್ಲಿಷ್ ತೋರಿಸಲಾಗಿದೆ.</p>}
    </div>
  );
}
