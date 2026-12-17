"use client";

import { useEffect, useRef, useState, useId } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Localized } from "@/lib/i18n/Localized";
import { useI18n } from "@/lib/i18n";
import { useSpeechInput } from "@/lib/lessons/useSpeechInput";
import { useLessonAudio } from "@/lib/lessons/useLessonAudio";
import styles from "./DiagramChatbot.module.css";

type Message = { role: "user" | "assistant"; text: string };

export function DiagramChatbot({ contextId, endpoint, uploaded = false, title, currentText, rate, onOpen, onClose }: {
  contextId: string; endpoint: string; uploaded?: boolean;
  title: string; currentText: string; rate: number; onOpen: () => void; onClose?: () => void;
}) {
  const { locale } = useI18n();
  const contextLabelId = useId();
  const questionId = useId();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const audio = useLessonAudio(locale, locale === "en");
  const microphone = useSpeechInput(locale, (transcript) => { setQuestion(transcript); void ask(transcript); }, false);
  const { stop: stopAudio, rate: answerRate, changeRate: changeAnswerRate } = audio;
  const { stop: stopMicrophone } = microphone;
  useEffect(() => {
    if (answerRate !== rate) changeAnswerRate(rate - answerRate);
  }, [rate, answerRate, changeAnswerRate]);
  useEffect(() => () => { controller.current?.abort(); stopAudio(); stopMicrophone(); }, [contextId, locale, stopAudio, stopMicrophone]);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      controller.current?.abort();
      controller.current = null;
      setBusy(false);
      microphone.stop();
      audio.stop();
      onClose?.();
    }
  }
  function openChat() {
    onOpen();
    setOpen(true);
    setError("");
    void microphone.start();
  }
  async function ask(source = question) {
    const text = source.trim();
    if (!text || controller.current) return;
    microphone.stop();
    audio.stop();
    setBusy(true);
    setError("");
    const request = new AbortController();
    controller.current = request;
    const timer = setTimeout(() => request.abort(), 55000);
    const history = messages.slice(-8);
    setMessages([...history, { role: "user", text }]);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: request.signal,
        body: JSON.stringify({ question: text, lang: locale, current_text: currentText, history }),
      });
      if (!response.ok) throw new Error("Tutor unavailable");
      const result: { answer: string; lesson_id?: string; run_id?: string } = await response.json();
      if (request.signal.aborted || controller.current !== request) return;
      if ((uploaded ? result.run_id : result.lesson_id) !== contextId || !result.answer?.trim()) throw new Error("Wrong lesson context");
      setMessages([...history, { role: "user", text }, { role: "assistant", text: result.answer }]);
      setQuestion("");
      audio.play({ text: result.answer, lang: locale });
    } catch {
      if (controller.current === request) setError(uploaded ? "The circuit tutor is unavailable. Please try again or ask your teacher." : "The lesson tutor is unavailable. Please try again or ask your teacher.");
    } finally {
      clearTimeout(timer);
      if (controller.current === request) { controller.current = null; setBusy(false); }
    }
  }

  return <Localized>
    <Button variant="secondary" onClick={openChat}>{uploaded ? "Ask about this circuit" : "Ask about this lesson"}</Button>
    <Dialog open={open} onOpenChange={changeOpen} title={uploaded ? "Circuit tutor" : "Lesson tutor"} describedBy={contextLabelId}>
      <p id={contextLabelId}>{uploaded ? "Questions use this circuit’s diagram and explanation." : "Questions use this lesson’s diagram and explanation."}</p>
      <p className={styles.notice}>Microphone audio uses browser speech recognition, or Sarvam transcription when browser recognition is unavailable.</p>
      <h3>{title}</h3>
      <div className={styles.messages} role="log" aria-label={uploaded ? "Circuit conversation" : "Lesson conversation"} aria-live="polite">
        {messages.map((message, index) => <div key={index} className={styles.message}>
          <strong>{message.role === "user" ? "You" : "Tutor"}</strong>
          <p>{message.text}</p>
        </div>)}
      </div>
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void ask(); }}>
        <label htmlFor={questionId}>Your question</label>
        <textarea id={questionId} maxLength={2000} value={question} onChange={(event) => setQuestion(event.target.value)} disabled={busy} />
        <div className={styles.actions}>
          <Button type="submit" disabled={busy || !question.trim()}>{busy ? "Thinking…" : "Ask question"}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => {
            audio.stop();
            if (microphone.listening) microphone.stop(); else void microphone.start();
          }}>{microphone.listening ? "Stop listening" : "Ask by voice"}</Button>
          {messages.some((message) => message.role === "assistant") && <Button variant="secondary" onClick={() => {
            if (audio.playing) audio.pause();
            else { const answer = [...messages].reverse().find((message) => message.role === "assistant"); if (answer) audio.play({ text: answer.text, lang: locale }); }
          }}>{audio.playing ? "Pause answer" : "Read answer"}</Button>}
        </div>
      </form>
      {microphone.listening && <p role="status">Listening for your question…</p>}
      {microphone.error && <p role="alert">{microphone.error}</p>}
      {audio.voiceUnavailable && <p role="status">No spoken voice is available for this language on this device.</p>}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  </Localized>;
}
