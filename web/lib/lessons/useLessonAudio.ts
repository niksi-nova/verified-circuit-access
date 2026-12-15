import { useCallback, useEffect, useRef, useState } from "react";
import { chooseNarrationVoice, readVoicePreference, voiceId, voicesForLanguage, voiceStorageKey } from "@/lib/narrationVoices";
import { nativeNarration } from "@/lib/nativeNarration";
import { speechLangFor } from "./audio";

export interface PlayRequest {
  text: string;
  lang: "en" | "kn";
}

/** Lessons narrate the displayed text directly. Keeping the utterance alive
 * also lets pause/resume distinguish unfinished speech from a finished line. */
export function useLessonAudio(lang: "en" | "kn" = "en", preferSystemVoice = false) {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const voicePreferences = useRef<Record<string, string>>({});
  const systemVoices = useRef<SpeechSynthesisVoice[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const generation = useRef(0);
  const rateRef = useRef(1);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastRequest = useRef<PlayRequest | null>(null);
  const onEndRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    generation.current += 1;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    const utterance = utteranceRef.current;
    utteranceRef.current = null;
    if (utterance) {
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
    }
    if (utterance && typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  const play = useCallback((request: PlayRequest, onEnd?: () => void, rateOverride?: number) => {
    stop();
    lastRequest.current = request;
    onEndRef.current = onEnd ?? null;
    setVoiceUnavailable(false);
    if (!window.speechSynthesis && systemVoices.current.length === 0) {
      setVoiceUnavailable(true);
      return;
    }

    const synthesis = window.speechSynthesis;
    const lang = speechLangFor(request.lang);
    const voices = voicesForLanguage(systemVoices.current, request.lang).length
      ? systemVoices.current : synthesis?.getVoices() ?? [];
    const voice = chooseNarrationVoice(voices, lang, voicePreferences.current[request.lang] ?? readVoicePreference(request.lang));
    // Choose an installed English voice even when en-IN is not installed.
    // Do not read Kannada text with an unrelated voice.
    if (voices.length > 0 && !voice) {
      setVoiceUnavailable(true);
      return;
    }
    if (voice?.voiceURI?.startsWith("native:")) {
      const currentGeneration = generation.current;
      setPlaying(true);
      nativeNarration(request.text, voice.name).then(async (blob) => {
        if (generation.current !== currentGeneration) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioUrl.current = url;
        audioRef.current = audio;
        audio.playbackRate = rateOverride ?? rateRef.current;
        audio.onended = () => {
          if (generation.current !== currentGeneration) return;
          stop();
          onEndRef.current?.();
        };
        audio.onerror = () => {
          if (generation.current !== currentGeneration) return;
          stop();
          setVoiceUnavailable(true);
        };
        await audio.play();
      }).catch(() => {
        if (generation.current !== currentGeneration) return;
        stop();
        setVoiceUnavailable(true);
      });
      return;
    }
    if (!synthesis || typeof SpeechSynthesisUtterance === "undefined") {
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
    if (audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
      return;
    }
    // Invalidate a system-voice request still loading so Pause cannot start it later.
    generation.current += 1;
    if (window.speechSynthesis) window.speechSynthesis.pause();
    setPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (!lastRequest.current) return;
    if (audioRef.current) {
      const current = audioRef.current;
      current.play().then(() => { if (audioRef.current === current) setPlaying(true); }).catch(() => {
        if (audioRef.current !== current) return;
        stop();
        setVoiceUnavailable(true);
      });
    } else if (utteranceRef.current && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      setPlaying(true);
    } else {
      // Some browsers discard the paused utterance. Restart the displayed
      // line instead of resuming an empty queue and silently doing nothing.
      play(lastRequest.current, onEndRef.current ?? undefined);
    }
  }, [play, stop]);

  const repeat = useCallback(() => {
    if (lastRequest.current) play(lastRequest.current, onEndRef.current ?? undefined);
  }, [play]);

  const changeRate = useCallback((delta: number) => {
    const next = Math.min(2, Math.max(0.5, rateRef.current + delta));
    rateRef.current = next;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
    else if (lastRequest.current && playing) play(lastRequest.current, onEndRef.current ?? undefined, next);
  }, [play, playing]);

  const changeVoice = useCallback((id: string) => {
    const voices = voicesForLanguage(systemVoices.current, lang).length
      ? systemVoices.current : window.speechSynthesis?.getVoices() ?? [];
    const voice = voicesForLanguage(voices, lang)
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
    if (!synthesis && !preferSystemVoice) return;
    const updateVoices = () => {
      const voices = voicesForLanguage(systemVoices.current, lang).length
        ? systemVoices.current : synthesis?.getVoices() ?? [];
      setAvailableVoices(voicesForLanguage(voices, lang));
      const chosen = chooseNarrationVoice(voices, speechLangFor(lang), voicePreferences.current[lang] ?? readVoicePreference(lang));
      setSelectedVoiceId(chosen ? voiceId(chosen) : "");
    };
    let active = true;
    if (preferSystemVoice) {
      void fetch("/api/narration/voices").then((response) => response.ok ? response.json() : [])
        .then((voices: SpeechSynthesisVoice[]) => {
          if (!active || !Array.isArray(voices)) return;
          const valid = voices.filter((voice) => typeof voice.name === "string" &&
            typeof voice.lang === "string" && typeof voice.voiceURI === "string" && voice.voiceURI.startsWith("native:"));
          systemVoices.current = [...new Map(valid.map((voice) => [voice.voiceURI, voice])).values()];
          updateVoices();
        }).catch(() => {});
    }
    updateVoices();
    synthesis?.addEventListener?.("voiceschanged", updateVoices);
    return () => {
      active = false;
      synthesis?.removeEventListener?.("voiceschanged", updateVoices);
    };
  }, [lang, preferSystemVoice]);

  const prefetch = useCallback((request: PlayRequest) => {
    const voices = voicesForLanguage(systemVoices.current, request.lang);
    const voice = chooseNarrationVoice(voices, speechLangFor(request.lang), voicePreferences.current[request.lang] ?? readVoicePreference(request.lang));
    if (voice) void nativeNarration(request.text, voice.name).catch(() => {});
  }, []);

  useEffect(() => stop, [stop]);

  return { playing, rate, voiceUnavailable, play, pause, resume, repeat, changeRate, stop,
    availableVoices, selectedVoiceId, changeVoice, prefetch };
}
