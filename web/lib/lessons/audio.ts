import type { Locale } from "@/lib/i18n";

export function stepAudioUrl(lessonId: string, stepId: string, lang: Locale): string {
  return `/audio/${lessonId}/${stepId}.${lang}.mp3`;
}

export function checkQuestionAudioUrl(lessonId: string, lang: Locale): string {
  return `/audio/${lessonId}/check-q.${lang}.mp3`;
}

export function checkAnswerAudioUrl(lessonId: string, lang: Locale): string {
  return `/audio/${lessonId}/check-a.${lang}.mp3`;
}

export function speechLangFor(lang: Locale): string {
  return lang === "kn" ? "kn-IN" : "en-IN";
}
