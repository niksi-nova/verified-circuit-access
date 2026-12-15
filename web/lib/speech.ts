export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** True once the browser has reported at least one voice for `lang`
 * (voice lists load asynchronously in some browsers). */
export function hasVoiceFor(lang: string): boolean {
  if (!speechSupported()) return false;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return true; // not loaded yet; don't false-negative
  const prefix = lang.split("-")[0];
  return voices.some((voice) => voice.lang.toLowerCase().startsWith(prefix.toLowerCase()));
}

export interface SpeakOptions {
  rate?: number;
  lang?: string;
  onEnd?: () => void;
}

/** Starts speaking `text`. Must be called from a user gesture handler —
 * browsers silently ignore speechSynthesis.speak() otherwise. */
export function speak(text: string, options: SpeakOptions = {}): void {
  if (!speechSupported()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = options.rate ?? 1;
  if (options.lang) utterance.lang = options.lang;
  if (options.onEnd) utterance.onend = options.onEnd;
  window.speechSynthesis.speak(utterance);
}

export function pauseSpeech(): void {
  if (speechSupported()) window.speechSynthesis.pause();
}

export function resumeSpeech(): void {
  if (speechSupported()) window.speechSynthesis.resume();
}

export function cancelSpeech(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}

export function isSpeaking(): boolean {
  return speechSupported() && window.speechSynthesis.speaking;
}

export function isPaused(): boolean {
  return speechSupported() && window.speechSynthesis.paused;
}
