"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AudioBar } from "@/components/ui/AudioBar";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { FigurePane } from "./FigurePane";
import { checkAnswerAudioUrl, checkQuestionAudioUrl, stepAudioUrl } from "@/lib/lessons/audio";
import { localize } from "@/lib/lessons/localize";
import { buildPlaybackQueue, firstIndexForTab, tabForItem, type LayerTab } from "@/lib/lessons/playback";
import { useLessonAudio } from "@/lib/lessons/useLessonAudio";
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
  const { locale } = useI18n();
  const [tab, setTab] = useState<LayerTab>("overview");
  const [index, setIndex] = useState<number | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [announcementFallback, setAnnouncementFallback] = useState(false);
  const [checkRevealed, setCheckRevealed] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const audio = useLessonAudio();

  const queue = useMemo(() => buildPlaybackQueue(lesson), [lesson]);

  const goTo = useCallback(
    (nextIndex: number, { andPlay = false }: { andPlay?: boolean } = {}) => {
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
        const url =
          item.kind === "follow-ref"
            ? undefined
            : item.kind === "check-question"
              ? checkQuestionAudioUrl(lesson.id, locale)
              : stepAudioUrl(lesson.id, item.stepId ?? "step", locale);
        audio.play({ url, text: localized.text, lang: locale }, () => {});
      }
      return clamped;
    },
    [queue, locale, lesson.id, audio],
  );

  function selectTab(nextTab: string) {
    const layerTab = nextTab as LayerTab;
    setTab(layerTab);
    const targetIndex = firstIndexForTab(queue, layerTab);
    goTo(targetIndex);
  }

  function playPause() {
    if (audio.playing) {
      audio.pause();
      return;
    }
    if (index === null) {
      goTo(0, { andPlay: true });
      return;
    }
    audio.resume();
  }

  function next() {
    goTo((index ?? -1) + 1, { andPlay: audio.playing || index === null });
  }

  function previous() {
    goTo((index ?? 1) - 1, { andPlay: audio.playing });
  }

  function repeat() {
    audio.repeat();
  }

  function revealAnswer() {
    setAnswerRevealed(true);
    const localized = localize(lesson.check.a, locale);
    audio.play({ url: checkAnswerAudioUrl(lesson.id, locale), text: localized.text, lang: locale }, () => {});
  }

  useEffect(() => {
    // Reset per-lesson state when navigating between lessons.
    /* eslint-disable react-hooks/set-state-in-effect */
    setIndex(null);
    setHighlightIds([]);
    setAnnouncement("");
    setCheckRevealed(false);
    setAnswerRevealed(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [lesson.id]);

  const highlightedNames = highlightIds
    .map((id) => lesson.parts.find((p) => p.id === id)?.name)
    .filter((name): name is NonNullable<typeof name> => Boolean(name))
    .map((name) => localize(name, locale).text);

  const overviewSteps = lesson.steps.filter((s) => s.kind === "purpose" || s.kind === "parts");
  const blockSteps = lesson.steps.filter((s) => s.kind === "follow");
  const detailSteps = lesson.steps.filter((s) => s.kind === "detail");

  function renderStepText(text: { en: string; kn: string }, key: string) {
    const localized = localize(text, locale);
    return (
      <p key={key} className={styles.checkText}>
        {localized.text}
        {localized.usedFallback && <span className={styles.voiceWarning}> (English — ಕನ್ನಡ not yet available)</span>}
      </p>
    );
  }

  return (
    <div className={styles.layout}>
      <div className={styles.columns}>
        <div className={styles.leftCol}>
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
                No spoken voice is available for this language on this device.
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
              <Button variant="secondary" onClick={() => index !== null && goTo(index)} disabled={index === null}>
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
        </div>
      </div>

      <AudioBar
        playing={audio.playing}
        caption={announcement || "Nothing is playing."}
        onPlayPause={playPause}
        onRepeat={repeat}
        onSlower={() => audio.changeRate(-RATE_STEP)}
        onFaster={() => audio.changeRate(RATE_STEP)}
      />
    </div>
  );
}
