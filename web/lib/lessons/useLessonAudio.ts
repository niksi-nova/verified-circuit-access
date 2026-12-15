import { useCallback, useEffect, useRef, useState } from "react";
import { chooseNarrationVoice, readVoicePreference, voiceId, voicesForLanguage, voiceStorageKey } from "@/lib/narrationVoices";
import { speechLangFor } from "./audio";

export interface PlayRequest {
  text: string;
  lang: "en" | "kn";
}

/** Lessons narrate the displayed text directly. Keeping the utterance alive
 * also lets pause/resume distinguish unfinished speech from a finished line. */
export function useLessonAudio(lang: "en" | "kn" = "en") {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const voicePreferences = useRef<Record<string, string>>({});
  const rateRef = useRef(1);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastRequest = useRef<PlayRequest | null>(null);
  const onEndRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    const utterance = utteranceRef.current;
    utteranceRef.current = null;
    if (utterance) {
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  const play = useCallback((request: PlayRequest, onEnd?: () => void, rateOverride?: number) => {
    stop();
    lastRequest.current = request;
    onEndRef.current = onEnd ?? null;
    setVoiceUnavailable(false);
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      setVoiceUnavailable(true);
      return;
    }

    const synthesis = window.speechSynthesis;
    const lang = speechLangFor(request.lang);
    const voices = synthesis.getVoices();
    const voice = chooseNarrationVoice(voices, lang, voicePreferences.current[request.lang] ?? readVoicePreference(request.lang));
    // Choose an installed English voice even when en-IN is not installed.
    // Do not read Kannada text with an unrelated voice.
    if (voices.length > 0 && !voice) {
      setVoiceUnavailable(true);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(request.text);
    utteranceRef.current = utterance;
    utterance.lang = voice?.lang ?? lang;
    if (voice) utterance.voice = voice;
    utterance.rate = rateOverride ?? rateRef.current;
    utterance.pitch = 1;
    utterance.onstart = () => {
      if (utteranceRef.current === utterance) setPlaying(true);
    };
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setPlaying(false);
      onEndRef.current?.();
    };
    utterance.onerror = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setPlaying(false);
      setVoiceUnavailable(true);
    };
    try {
      // Cancel does not consistently clear the browser's paused state.
      synthesis.resume();
      synthesis.speak(utterance);
      setPlaying(true);
    } catch {
      utteranceRef.current = null;
      setPlaying(false);
      setVoiceUnavailable(true);
    }
  }, [stop]);

  const pause = useCallback(() => {
    if (window.speechSynthesis) window.speechSynthesis.pause();
    setPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (!lastRequest.current) return;
    if (utteranceRef.current && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      setPlaying(true);
    } else {
      // Some browsers discard the paused utterance. Restart the displayed
      // line instead of resuming an empty queue and silently doing nothing.
      play(lastRequest.current, onEndRef.current ?? undefined);
    }
  }, [play]);

  const repeat = useCallback(() => {
    if (lastRequest.current) play(lastRequest.current, onEndRef.current ?? undefined);
  }, [play]);

  const changeRate = useCallback((delta: number) => {
    const next = Math.min(2, Math.max(0.5, rateRef.current + delta));
    rateRef.current = next;
    setRate(next);
    if (lastRequest.current && playing) play(lastRequest.current, onEndRef.current ?? undefined, next);
  }, [play, playing]);

  const changeVoice = useCallback((id: string) => {
    const voice = voicesForLanguage(window.speechSynthesis?.getVoices() ?? [], lang)
      .find((candidate) => voiceId(candidate) === id);
    if (!voice) return;
    voicePreferences.current[lang] = id;
    try { window.localStorage.setItem(voiceStorageKey(lang), id); } catch { /* Storage is optional. */ }
    setSelectedVoiceId(id);
    if (playing && lastRequest.current) {
      play(lastRequest.current, onEndRef.current ?? undefined);
    } else {
      // Resume should use the new voice even if the previous line was paused.
      stop();
    }
  }, [lang, play, playing, stop]);

  useEffect(() => {
    const synthesis = window.speechSynthesis;
    if (!synthesis) return;
    const updateVoices = () => {
      const voices = synthesis.getVoices();
      setAvailableVoices(voicesForLanguage(voices, lang));
      const chosen = chooseNarrationVoice(voices, speechLangFor(lang), voicePreferences.current[lang] ?? readVoicePreference(lang));
      setSelectedVoiceId(chosen ? voiceId(chosen) : "");
    };
    updateVoices();
    synthesis.addEventListener?.("voiceschanged", updateVoices);
    return () => synthesis.removeEventListener?.("voiceschanged", updateVoices);
  }, [lang]);

  useEffect(() => stop, [stop]);

  return { playing, rate, voiceUnavailable, play, pause, resume, repeat, changeRate, stop,
    availableVoices, selectedVoiceId, changeVoice };
}
