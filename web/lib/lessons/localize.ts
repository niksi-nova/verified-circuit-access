import type { BilingualText } from "./schema";
import type { Locale } from "@/lib/i18n";

export interface LocalizedText {
  text: string;
  usedFallback: boolean;
}

/** Kannada text that is missing or blank falls back to English, with
 * the caller expected to show a small note (never a silent swap). */
export function localize(value: BilingualText, locale: Locale): LocalizedText {
  if (locale === "en") return { text: value.en, usedFallback: false };
  const kn = value.kn?.trim();
  if (kn) return { text: kn, usedFallback: false };
  return { text: value.en, usedFallback: true };
}
