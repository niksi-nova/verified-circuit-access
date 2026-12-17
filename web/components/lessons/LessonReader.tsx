"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useCallback, useEffect, useMemo, useRef, useState, useId } from "react";
import { AudioBar } from "@/components/ui/AudioBar";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { LessonChatbot } from "./LessonChatbot";
import { LessonDownloads } from "./LessonDownloads";
import { FigurePane } from "./FigurePane";
import { localize } from "@/lib/lessons/localize";
import { buildPlaybackQueue, firstIndexForTab, tabForItem, type LayerTab } from "@/lib/lessons/playback";
import { useSpeechInput } from "@/lib/lessons/useSpeechInput";
import { parseLessonCommand } from "@/lib/lessons/voiceCommands";
import { useLessonAudio } from "@/lib/lessons/useLessonAudio";
import { voiceId } from "@/lib/narrationVoices";
import { useI18n } from "@/lib/i18n";
import type { Lesson } from "@/lib/lessons/schema";
import styles from "./LessonReader.module.css";

const RATE_STEP = 0.25;

export function LessonReader({
  lesson,
  figureSrc,
  figureAlt,
}: {
  lesson: Lesson;
  figureSrc?: string;
  figureAlt?: string;
}) {
  const { locale, text: translate } = useI18n();
  const voiceSelectId = useId();
  const rateSelectId = useId();
  const [tab, setTab] = useState<LayerTab>("overview");
  const [index, setIndex] = useState<number | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [announcementFallback, setAnnouncementFallback] = useState(false);
  const [checkRevealed, setCheckRevealed] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const audio = useLessonAudio(locale, locale === "en");
  const { play, stop } = audio;
  const [waiting, setWaiting] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingIndex = useRef<number | null>(null);
  const pausedSpeech = useRef(false);
  const answerActive = useRef(false);
  const [voiceCommandsEnabled, setVoiceCommandsEnabled] = useState(true);
  const [lastCommand, setLastCommand] = useState("");
  const voiceInput = useSpeechInput(locale, handleVoiceCommand, true, (text) => parseLessonCommand(text) !== null);

  function handleVoiceCommand(transcript: string) {
    const command = parseLessonCommand(transcript);
    if (!command || !voiceCommandsEnabled) return;
    setLastCommand(transcript);
    if (command === "pause" && (audio.playing || waiting)) playPause();
    else if (command === "play" && !audio.playing && !waiting) playPause();
    else if (command === "slower") audio.changeRate(-RATE_STEP);
    else if (command === "faster") audio.changeRate(RATE_STEP);
    else if (command === "next") next();
    else if (command === "previous") previous();
    else if (command === "repeat") repeat();
    else if (command === "stop-listening") { setVoiceCommandsEnabled(false); voiceInput.stop(); }
  }

  const clearAdvance = useCallback(() => {
    if (advanceTimer.current !== null) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    setWaiting(false);
  }, []);

  const queue = useMemo(() => buildPlaybackQueue(lesson), [lesson]);

  const goTo = useCallback(
    function navigate(nextIndex: number, { andPlay = false }: { andPlay?: boolean } = {}) {
      clearAdvance();
      pendingIndex.current = null;
      pausedSpeech.current = false;
      answerActive.current = false;
      stop();
      const clamped = Math.max(0, Math.min(queue.length - 1, nextIndex));
      const item = queue[clamped];
      setIndex(clamped);
      setHighlightIds(item.refs);
      const localized = localize(item.text, locale);
      setAnnouncement(localized.text);
      setAnnouncementFallback(localized.usedFallback);
      const mappedTab = tabForItem(item.kind);
      if (mappedTab) setTab(mappedTab);
      if (item.kind === "check-question") setCheckRevealed(true);

      if (andPlay) {
        // Speak the same localized text that is displayed in Now speaking.
        play({ text: localized.text, lang: localized.usedFallback ? "en" : locale }, () => {
          if (clamped >= queue.length - 1) return;
          pendingIndex.current = clamped + 1;
          setWaiting(true);
          advanceTimer.current = setTimeout(() => {
            navigate(clamped + 1, { andPlay: true });
          }, 2500);
        });
      }
      return clamped;
    },
    [queue, locale, play, stop, clearAdvance],
  );

  function selectTab(nextTab: string) {
    const layerTab = nextTab as LayerTab;
    setTab(layerTab);
    const targetIndex = firstIndexForTab(queue, layerTab);
    goTo(targetIndex, { andPlay: audio.playing || waiting });
  }

  function playPause() {
    if (!audio.playing && !waiting && voiceCommandsEnabled) void voiceInput.start();
    if (audio.playing || waiting) {
      pausedSpeech.current = audio.playing;
      clearAdvance();
      audio.pause();
      return;
    }
    if (pendingIndex.current !== null) {
      goTo(pendingIndex.current, { andPlay: true });
    } else if (pausedSpeech.current) {
      pausedSpeech.current = false;
      audio.resume();
    } else if (answerActive.current) {
      audio.repeat();
    } else {
      goTo(index ?? 0, { andPlay: true });
    }
  }

  function next() {
    if (index === null && voiceCommandsEnabled) void voiceInput.start();
    goTo((index ?? -1) + 1, { andPlay: audio.playing || waiting || index === null });
  }

  function previous() {
    goTo((index ?? 1) - 1, { andPlay: audio.playing || waiting });
  }

  function repeat() {
    clearAdvance();
    pendingIndex.current = null;
    pausedSpeech.current = false;
    if (answerActive.current) audio.repeat();
    else goTo(index ?? 0, { andPlay: true });
  }

  function testVoice() {
    clearAdvance();
    pendingIndex.current = null;
    pausedSpeech.current = false;
    answerActive.current = false;
    const sample = translate("This is the selected reading voice. I will read your circuit explanation clearly.");
    setAnnouncement(sample);
    setAnnouncementFallback(false);
    play({ text: sample, lang: locale });
  }

  function revealAnswer() {
    clearAdvance();
    pendingIndex.current = null;
    pausedSpeech.current = false;
    answerActive.current = true;
    setAnswerRevealed(true);
    const localized = localize(lesson.check.a, locale);
    setAnnouncement(localized.text);
    setAnnouncementFallback(localized.usedFallback);
    setHighlightIds([]);
    play({ text: localized.text, lang: localized.usedFallback ? "en" : locale });
  }

  useEffect(() => {
    // Reset playback when the lesson or narration language changes.
    setTab("overview");
    setIndex(null);
    setHighlightIds([]);
    setAnnouncement("");
    setAnnouncementFallback(false);
    setWaiting(false);
    pendingIndex.current = null;
    pausedSpeech.current = false;
    answerActive.current = false;
    setCheckRevealed(false);
    setAnswerRevealed(false);
    return () => {
      if (advanceTimer.current !== null) clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
      stop();
    };
  }, [lesson.id, locale, stop]);

  const highlightedNames = highlightIds
    .map((id) => lesson.parts.find((p) => p.id === id)?.name)
    .filter((name): name is NonNullable<typeof name> => Boolean(name))
    .map((name) => localize(name, locale).text);

  const overviewSteps = lesson.steps.filter((s) => s.kind === "purpose" || s.kind === "parts");
  const blockSteps = lesson.steps.filter((s) => s.kind === "follow");
  const detailSteps = lesson.steps.filter((s) => s.kind === "detail");

  function renderStepText(text: { en: string; kn: string }, key: string) {
    const localized = localize(text, locale);
    return <Localized key={key}>{(
      <p className={styles.checkText}>
        {localized.text}
        {localized.usedFallback && <span className={styles.voiceWarning}> (English — ಕನ್ನಡ not yet available)</span>}
      </p>
    )}</Localized>;
  }

  return <Localized>{(
    <div className={styles.layout}>
      <div className={styles.columns}>
        <div className={styles.leftCol}>
          <div className={styles.voiceField}>
            <label htmlFor={voiceSelectId}>Reading voice</label>
            <select id={voiceSelectId} value={audio.selectedVoiceId}
              onChange={(event) => audio.changeVoice(event.target.value)}
              disabled={audio.availableVoices.length === 0}>
              {audio.availableVoices.length === 0 && <option value="">Browser default</option>}
              {audio.availableVoices.map((voice) => (
                <option key={voiceId(voice)} value={voiceId(voice)}>{voice.name} ({voice.lang})</option>
              ))}
            </select>
            <Button variant="secondary" onClick={testVoice}>Test voice</Button>
          </div>
          <div className={styles.speedField}>
            <label htmlFor={rateSelectId}>Speed</label>
            <select id={rateSelectId} value={audio.rate}
              onChange={(event) => audio.changeRate(Number(event.target.value) - audio.rate)}>
              {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                <option key={rate} value={rate}>{rate}×</option>
              ))}
            </select>
          </div>
          {voiceInput.listening && <div className={styles.voiceStatus}>
            <p role="status">Listening for voice commands</p>
            <Button variant="secondary" onClick={() => { setVoiceCommandsEnabled(false); voiceInput.stop(); }}>Stop listening</Button>
          </div>}
          <details className={styles.voiceCommands}>
            <summary>Voice commands</summary>
            <label><input type="checkbox" checked={voiceCommandsEnabled} onChange={(event) => {
              setVoiceCommandsEnabled(event.target.checked);
              if (!event.target.checked) voiceInput.stop();
              else if (audio.playing || waiting) void voiceInput.start();
            }} /> Listen when I play the lesson</label>
            <p>Say play, pause, continue, slow, faster, next or repeat in English or Kannada. The command language follows the lesson language.</p>
            <p>Microphone audio uses browser speech recognition, or Sarvam transcription when browser recognition is unavailable.</p>
            {!voiceInput.listening && <p>Microphone is off</p>}
            {lastCommand && <p>Last command: {lastCommand}</p>}
          </details>
          {voiceInput.error && <p className={styles.voiceWarning} role="alert">{voiceInput.error}</p>}
          <Tabs
            className={styles.tabs}
            label="Explanation layer"
            value={tab}
            onValueChange={selectTab}
            numberKeyShortcuts
            items={[
              {
                value: "overview",
                label: "Big picture",
                shortcutKey: "1",
                content: (
                  <div className={styles.scrollPane}>
                    {overviewSteps.map((s) => renderStepText(s.text, s.id))}
                  </div>
                ),
              },
              {
                value: "blocks",
                label: "Main blocks",
                shortcutKey: "2",
                content: (
                  <div className={styles.scrollPane}>
                    {blockSteps.map((s) => renderStepText(s.text, s.id))}
                    <p className={styles.checkText}>
                      Parts: {lesson.parts.map((p) => localize(p.name, locale).text).join(", ")}
                    </p>
                  </div>
                ),
              },
              {
                value: "details",
                label: "Every part",
                shortcutKey: "3",
                content: (
                  <div className={styles.scrollPane}>
                    {detailSteps.map((s) => renderStepText(s.text, s.id))}
                  </div>
                ),
              },
            ]}
          />

          <section className={styles.nowSpeaking} aria-label="Now speaking">
            <h2>Now speaking</h2>
            <p className={styles.announcement} aria-live="polite" role="status">
              {announcement || "Select Start to follow the lesson from the first step."}
            </p>
            {announcementFallback && (
              <p className={styles.voiceWarning}>English shown — ಕನ್ನಡ not yet available for this line.</p>
            )}
            {audio.voiceUnavailable && (
              <p className={styles.voiceWarning} role="alert">
                Read aloud could not start. Select Resume to try again, or choose a language with an installed voice.
              </p>
            )}
          </section>

          <section className={styles.follow} aria-label="Follow the wire">
            <h2>Follow the wire</h2>
            <div className={styles.followButtons}>
              <Button variant="secondary" onClick={previous} disabled={index === null || index === 0}>
                Previous part
              </Button>
              <Button variant="primary" onClick={next} disabled={index !== null && index >= queue.length - 1}>
                {index === null ? "Start" : "Next part"}
              </Button>
              <Button variant="secondary" onClick={() => index !== null && goTo(index, { andPlay: audio.playing || waiting })} disabled={index === null}>
                Where am I
              </Button>
            </div>
            {highlightedNames.length > 0 && (
              <p className={styles.checkText} aria-live="polite">
                Highlighted: {highlightedNames.join(", ")}
              </p>
            )}
          </section>

          <section className={styles.checkPane} aria-label="Check yourself">
            <h2>Check yourself</h2>
            {!checkRevealed ? (
              <Button variant="secondary" onClick={() => goTo(queue.length - 1, { andPlay: true })}>
                Show the question
              </Button>
            ) : (
              <>
                {renderStepText(lesson.check.q, "check-q")}
                {!answerRevealed ? (
                  <Button variant="primary" onClick={revealAnswer}>
                    Show and hear the answer
                  </Button>
                ) : (
                  renderStepText(lesson.check.a, "check-a")
                )}
              </>
            )}
          </section>
        </div>

        <div className={styles.rightCol}>
          {figureSrc && <FigurePane src={figureSrc} alt={figureAlt ?? lesson.title.en} />}
          <LessonDownloads lessonId={lesson.id} />
          <LessonChatbot key={`${lesson.id}:${locale}`} lessonId={lesson.id} title={localize(lesson.title, locale).text}
            currentText={announcement || localize(lesson.steps[0].text, locale).text}
            rate={audio.rate} onOpen={() => {
              voiceInput.stop(); clearAdvance();
              pausedSpeech.current = audio.playing; audio.pause();
            }} />
        </div>
      </div>

      <AudioBar
        className={styles.lessonAudio}
        playing={audio.playing || waiting}
        caption={announcement || "Nothing is playing."}
        onPlayPause={playPause}
        onRepeat={repeat}
        onSlower={() => audio.changeRate(-RATE_STEP)}
        onFaster={() => audio.changeRate(RATE_STEP)}
      />
    </div>
  )}</Localized>;
}
