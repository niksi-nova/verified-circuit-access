"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: { isFinal: boolean; 0: { transcript: string } }[]; resultIndex: number }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; abort: () => void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

/** User-initiated microphone input. Every exit path releases the microphone and stale results are discarded. */
export function useSpeechInput(locale: "en" | "kn", onTranscript: (text: string) => void, continuous = true, acceptInterim?: (text: string) => boolean) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [usingSarvam, setUsingSarvam] = useState(false);
  const handler = useRef(onTranscript);
  useEffect(() => { handler.current = onTranscript; }, [onTranscript]);
  const interimFilter = useRef(acceptInterim);
  useEffect(() => { interimFilter.current = acceptInterim; }, [acceptInterim]);
  const active = useRef(false);
  const generation = useRef(0);
  const recognition = useRef<Recognition | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const context = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    active.current = false;
    generation.current += 1;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const current = recognition.current;
    recognition.current = null;
    if (current) { current.onend = null; current.onresult = null; current.onerror = null; current.abort(); }
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    void context.current?.close();
    context.current = null;
    request.current?.abort();
    request.current = null;
    setListening(false);
  }, []);

  const start = useCallback(async function begin(forceRecording = false) {
    if (active.current) return;
    active.current = true;
    const token = ++generation.current;
    setError("");
    const Speech = forceRecording ? undefined : (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (Speech) {
      setUsingSarvam(false);
      const current = new Speech();
      recognition.current = current;
      current.lang = locale === "kn" ? "kn-IN" : "en-IN";
      // Keep command mode alive by restarting short recognition sessions. Some
      // browsers never finalize continuous results while narration is audible.
      current.continuous = false;
      current.interimResults = continuous;
      const delivered = new Set<number>();
      current.onresult = (event) => {
        if (!active.current || token !== generation.current) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript.trim();
          if (!delivered.has(i) && transcript && (result.isFinal || continuous && interimFilter.current?.(transcript))) {
            delivered.add(i);
            if (!continuous) stop();
            handler.current(transcript);
            if (!continuous || !active.current || token !== generation.current) return;
          }
        }
      };
      current.onerror = (event) => {
        if (!active.current || token !== generation.current) return;
        if (["network", "language-not-supported", "service-not-allowed"].includes(event.error)) {
          stop();
          void begin(true);
          return;
        }
        if (event.error === "no-speech" || event.error === "aborted") return;
        stop();
        setError("Microphone listening could not start. Check browser microphone permission, or use the controls.");
      };
      current.onend = () => {
        if (!active.current || token !== generation.current) return;
        if (continuous) timer.current = setTimeout(() => {
          if (!active.current || token !== generation.current) return;
          delivered.clear();
          try { current.start(); } catch { stop(); setError("Microphone listening could not start. Check browser microphone permission, or use the controls."); }
        }, 250);
        else stop();
      };
      try { current.start(); setListening(true); } catch { stop(); setError("Microphone listening could not start. Check browser microphone permission, or use the controls."); }
      return;
    }
    // Firefox and other browsers without SpeechRecognition use short microphone clips.
    setUsingSarvam(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("Microphone unavailable");
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!active.current || token !== generation.current) { media.getTracks().forEach((track) => track.stop()); return; }
      stream.current = media;
      const audio = new AudioContext();
      context.current = audio;
      await audio.resume();
      if (!active.current || token !== generation.current) return;
      const analyser = audio.createAnalyser();
      analyser.fftSize = 2048;
      audio.createMediaStreamSource(media).connect(analyser);
      const signal = new Float32Array(analyser.fftSize);
      setListening(true);
      function capture() {
        if (!active.current || token !== generation.current) return;
        const mime = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
        const recording = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
        recorder.current = recording;
        const chunks: BlobPart[] = [];
        const began = Date.now();
        let heard = false;
        let lastSpeech = began;
        recording.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recording.onstop = async () => {
          if (!active.current || token !== generation.current) return;
          if (heard && chunks.length) {
            try {
              const controller = new AbortController();
              request.current = controller;
              const form = new FormData();
              form.append("file", new Blob(chunks, { type: recording.mimeType }), "lesson-audio.webm");
              form.append("lang", locale);
              const response = await fetch("/api/lessons/speech/transcribe", { method: "POST", body: form, signal: controller.signal });
              if (!response.ok) throw new Error("Speech unavailable");
              const result: { transcript: string } = await response.json();
              if (!active.current || token !== generation.current) return;
              if (!continuous) stop();
              if (result.transcript?.trim()) handler.current(result.transcript.trim());
            } catch {
              if (active.current && token === generation.current) { stop(); setError("Speech transcription is unavailable. Use the controls or type your question."); }
            }
          }
          if (active.current && token === generation.current) capture();
        };
        recording.start();
        function check() {
          if (!active.current || token !== generation.current || recording.state !== "recording") return;
          analyser.getFloatTimeDomainData(signal);
          const rms = Math.sqrt(signal.reduce((total, value) => total + value * value, 0) / signal.length);
          if (rms > 0.025) { heard = true; lastSpeech = Date.now(); }
          if (Date.now() - began >= (continuous ? 12000 : 30000) || heard && Date.now() - lastSpeech > 650) recording.stop();
          else timer.current = setTimeout(check, 60);
        }
        check();
      }
      capture();
    } catch {
      if (token === generation.current) { stop(); setError("Microphone listening could not start. Check browser microphone permission, or use the controls."); }
    }
  }, [locale, continuous, stop]);

  useEffect(() => stop, [locale, stop]);
  return { listening, error, usingSarvam, start, stop };
}
