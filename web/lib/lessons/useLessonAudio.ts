import { useCallback, useEffect, useRef, useState } from "react";
import { cancelSpeech, hasVoiceFor, pauseSpeech, resumeSpeech, speak, speechSupported } from "@/lib/speech";
import { speechLangFor } from "./audio";

export interface PlayRequest {
  /** Omit for speech-only playback (e.g. a single part name while
   * stepping through "Follow the wire" — there is no per-ref manifest
   * file, only per-step ones). */
  url?: string;
  text: string;
  lang: "en" | "kn";
}

/** Audio-file-first, speech-synthesis-fallback playback for lessons:
 * tries the manifest mp3 named by `url` (when given); if it fails to
 * load (file not committed, or missing for this step) or no url is
 * given at all, falls back to the Web Speech API with the matching
 * locale. Rate control works the same way either way —
 * HTMLAudioElement and SpeechSynthesisUtterance both expose a
 * `rate`/`playbackRate`. */
export function useLessonAudio() {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastRequest = useRef<PlayRequest | null>(null);
  const onEndRef = useRef<(() => void) | null>(null);

  const stopCurrent = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onerror = null;
      audioRef.current.onended = null;
      audioRef.current = null;
    }
    cancelSpeech();
  }, []);

  const play = useCallback(
    (request: PlayRequest, onEnd?: () => void, rateOverride?: number) => {
      stopCurrent();
      lastRequest.current = request;
      onEndRef.current = onEnd ?? null;
      setVoiceUnavailable(false);
      const effectiveRate = rateOverride ?? rate;
      const speechLang = speechLangFor(request.lang);

      const fallbackToSpeech = () => {
        if (!speechSupported()) {
          setVoiceUnavailable(true);
          setPlaying(false);
          return;
        }
        if (!hasVoiceFor(speechLang)) setVoiceUnavailable(true);
        speak(request.text, {
          rate: effectiveRate,
          lang: speechLang,
          onEnd: () => {
            setPlaying(false);
            onEndRef.current?.();
          },
        });
        setPlaying(true);
      };

      if (!request.url) {
        fallbackToSpeech();
        return;
      }

      const audio = new Audio(request.url);
      audio.playbackRate = effectiveRate;
      audio.onended = () => {
        setPlaying(false);
        onEndRef.current?.();
      };
      audio.onerror = fallbackToSpeech;
      audioRef.current = audio;
      audio.play().then(
        () => setPlaying(true),
        () => fallbackToSpeech(),
      );
    },
    [rate, stopCurrent],
  );

  const pause = useCallback(() => {
    if (audioRef.current) audioRef.current.pause();
    else pauseSpeech();
    setPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current) {
      void audioRef.current.play();
      setPlaying(true);
    } else if (lastRequest.current) {
      resumeSpeech();
      setPlaying(true);
    }
  }, []);

  const repeat = useCallback(() => {
    if (lastRequest.current) play(lastRequest.current, onEndRef.current ?? undefined);
  }, [play]);

  const changeRate = useCallback(
    (delta: number) => {
      const next = Math.min(2, Math.max(0.5, rate + delta));
      setRate(next);
      if (audioRef.current) {
        audioRef.current.playbackRate = next;
      } else if (lastRequest.current && playing) {
        // speechSynthesis has no live rate change; restart at the new rate.
        play(lastRequest.current, onEndRef.current ?? undefined, next);
      }
    },
    [rate, playing, play],
  );

  useEffect(() => stopCurrent, [stopCurrent]);

  return { playing, rate, voiceUnavailable, play, pause, resume, repeat, changeRate, stop: stopCurrent };
}
