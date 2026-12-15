"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import en from "./messages/en";
import kn from "./messages/kn";
import { normalizeText, translateText } from "./translate";
import type { MessageKey } from "./messages/en";

export const LOCALE_STORAGE_KEY = "braille-press:locale";
export const LOCALES = ["en", "kn"] as const;
export type Locale = (typeof LOCALES)[number];

const TABLES: Record<Locale, Partial<Record<MessageKey, string>>> = { en, kn };

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
  text: (source: string) => string;
  requestTranslations: (sources: string[]) => void;
  translating: boolean;
  translationError: boolean;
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
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);
  const [translationError, setTranslationError] = useState(false);
  const queued = useRef(new Set<string>());
  const attempted = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current); }; }, []);
  const requestTranslations = useCallback((sources: string[]) => {
    for (const source of sources) {
      const normalized = normalizeText(source);
      if (!attempted.current.has(normalized)) {
        attempted.current.add(normalized);
        queued.current.add(normalized);
      }
    }
    if (!queued.current.size || timer.current) return;
    timer.current = setTimeout(async () => {
      if (mounted.current) setTranslating(true);
      try {
        while (queued.current.size && mounted.current) {
          const texts = [...queued.current].slice(0, 40);
          texts.forEach((text) => queued.current.delete(text));
          const response = await fetch("/api/localization/kannada", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts }),
          });
          if (!response.ok) throw new Error("Translation unavailable");
          const result: { translations: Record<string, string>; unavailable?: string[] } = await response.json();
          if (mounted.current) {
            setExtra((previous) => ({ ...previous, ...result.translations }));
            if (result.unavailable?.length) setTranslationError(true);
          }
        }
      } catch {
        queued.current.clear();
        if (mounted.current) setTranslationError(true);
      } finally {
        timer.current = null;
        if (mounted.current) setTranslating(false);
      }
    }, 80);
  }, []);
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

  const text = useCallback((source: string) => translateText(source, locale, extra), [locale, extra]);
  const t = useCallback((key: MessageKey) => TABLES[locale][key] ?? text(en[key]), [locale, text]);

  const value = useMemo(() => ({ locale, setLocale, t, text, requestTranslations, translating, translationError }), [locale, setLocale, t, text, requestTranslations, translating, translationError]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    // Outside the provider (e.g. a unit test), fall back to English only.
    return { locale: "en", setLocale: () => {}, t: (key) => en[key], text: (source) => source, requestTranslations: () => {}, translating: false, translationError: false };
  }
  return context;
}

export function useT() {
  return useI18n().t;
}
