"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import en from "./messages/en";
import kn from "./messages/kn";
import type { MessageKey } from "./messages/en";

export const LOCALE_STORAGE_KEY = "braille-press:locale";
export const LOCALES = ["en", "kn"] as const;
export type Locale = (typeof LOCALES)[number];

const TABLES: Record<Locale, Partial<Record<MessageKey, string>>> = { en, kn };

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return stored === "kn" ? "kn" : "en";
  } catch {
    return "en";
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    // localStorage is browser-only; sync once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocaleState(readStoredLocale());
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // localStorage unavailable; locale still applies for this page load.
    }
  }, []);

  const t = useCallback(
    (key: MessageKey) => TABLES[locale][key] ?? en[key],
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    // Outside the provider (e.g. a unit test), fall back to English only.
    return { locale: "en", setLocale: () => {}, t: (key) => en[key] };
  }
  return context;
}

export function useT() {
  return useI18n().t;
}
