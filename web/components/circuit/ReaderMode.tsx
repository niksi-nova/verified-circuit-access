"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useId, type ReactNode } from "react";
import { AudioBar } from "@/components/ui/AudioBar";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Tabs } from "@/components/ui/Tabs";
import { BrailleDownload } from "@/components/circuit/BrailleDownload";
import { voiceId } from "@/lib/narrationVoices";
import { DiagramOverlay } from "@/components/circuit/DiagramOverlay";
import { summarizeCircuit } from "@/lib/circuitSummary";
import { followTheWireOrder } from "@/lib/followTheWire";
import { useT } from "@/lib/i18n";
import { useLessonAudio } from "@/lib/lessons/useLessonAudio";
import { plainName } from "@/lib/plainNames";
import { isTypingTarget } from "@/lib/shortcuts";
import { speechSupported } from "@/lib/speech";
import type { Circuit, ExplanationSentence, ReviewStatus } from "@/lib/types";
import styles from "./ReaderMode.module.css";

const RATE_STEP = 0.25;

function describeStep(circuit: Circuit, id: string): string {
  const comp = circuit.components.find((c) => c.id === id);
  if (!comp) return "";
  const nets = circuit.nets.filter((n) => n.components.includes(id));
  const connections = nets
    .map((n) => {
      const others = n.components.filter((other) => other !== id);
      return others.length > 0
        ? `${n.label} (with ${others.join(", ")})`
        : `${n.label} alone`;
    })
    .join("; ");
  const status = comp.flags.level === "needs check" ? "needs a check" : "not flagged, not independently verified";
  return `${id}, a ${plainName(comp.category)}. Connects to ${connections || "nothing"}. Status: ${status}.`;
}

function SentenceRow({
  sentence,
  onShowSource,
}: {
  sentence: ExplanationSentence;
  onShowSource: (s: ExplanationSentence) => void;
}) {
  const hasSource = sentence.components.length > 0 || sentence.nets.length > 0;
  return (
    <p className={styles.sentence}>
      <span>{sentence.text}</span>
      {hasSource && (
        <button
          type="button"
          className={styles.sourceButton}
          onFocus={() => onShowSource(sentence)}
          onClick={() => onShowSource(sentence)}
        >
          source
        </button>
      )}
    </p>
  );
}

export function ReaderMode({
  circuit,
  status,
  shortcutsDisabled,
  showBanner = true,
  flowLayout = false,
  explanationControls,
}: {
  circuit: Circuit;
  status: ReviewStatus;
  shortcutsDisabled: boolean;
  showBanner?: boolean;
  flowLayout?: boolean;
  explanationControls?: ReactNode;
}) {
  const t = useT();
  const [tab, setTab] = useState("overview");
  const [followIndex, setFollowIndex] = useState<number | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [pictureVisible, setPictureVisible] = useState(true);
  const [largerOpen, setLargerOpen] = useState(false);
  const audio = useLessonAudio("en", true);
  const { play, stop, prefetch } = audio;
  const voiceSelectId = useId();
  const [waiting, setWaiting] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingIndex = useRef<number | null>(null);
  const pausedSpeech = useRef(false);
  const continueReading = useRef(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // speechSynthesis is browser-only; avoid an SSR/client markup mismatch.
    setCanSpeak(speechSupported());
  }, []);

  useEffect(() => {
    // Collapse the picture by default on narrow screens so "Now speaking"
    // and "Follow the wire" are visible without scrolling.
    if (window.matchMedia("(max-width: 760px)").matches) {
      setPictureVisible(false);
    }
  }, []);

  const { contents, purpose } = summarizeCircuit(circuit);
  const order = useMemo(() => followTheWireOrder(circuit), [circuit]);

  const narration = useMemo(() => {
    if (circuit.student_explanation) {
      return circuit.student_explanation.sections.flatMap((section) => [
        { text: section.title, components: [], nets: [] }, ...section.sentences,
      ]);
    }
    return order.map((id) => ({ text: describeStep(circuit, id), components: [id], nets: [] }));
  }, [circuit, order]);

  const clearAdvance = useCallback(() => {
    if (advanceTimer.current !== null) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    setWaiting(false);
  }, []);

  const goTo = useCallback(function navigate(index: number, { andSpeak = false }: { andSpeak?: boolean } = {}) {
    clearAdvance();
    pendingIndex.current = null;
    pausedSpeech.current = false;
    stop();
    continueReading.current = andSpeak;
    if (!narration.length) return;
    const clamped = Math.max(0, Math.min(narration.length - 1, index));
    const item = narration[clamped];
    setFollowIndex(clamped);
    setHighlightIds(item.components);
    setAnnouncement(item.text);
    if (andSpeak) {
      const upcoming = narration[clamped + 1];
      if (upcoming) prefetch({ text: upcoming.text, lang: "en" });
      play({ text: item.text, lang: "en" }, () => {
        if (!continueReading.current || clamped >= narration.length - 1) return;
        pendingIndex.current = clamped + 1;
        setWaiting(true);
        advanceTimer.current = setTimeout(() => navigate(clamped + 1, { andSpeak: true }), 2500);
      });
    }
  }, [narration, play, stop, prefetch, clearAdvance]);

  function playPause() {
    if (audio.playing || waiting) {
      pausedSpeech.current = audio.playing;
      continueReading.current = false;
      clearAdvance();
      audio.pause();
    } else if (pendingIndex.current !== null) {
      goTo(pendingIndex.current, { andSpeak: true });
    } else if (pausedSpeech.current) {
      pausedSpeech.current = false;
      continueReading.current = true;
      audio.resume();
    } else {
      goTo(followIndex ?? 0, { andSpeak: true });
    }
  }

  function repeat() {
    goTo(followIndex ?? 0, { andSpeak: true });
  }

  function testVoice() {
    continueReading.current = false;
    clearAdvance();
    pendingIndex.current = null;
    pausedSpeech.current = false;
    setFollowIndex(null);
    setHighlightIds([]);
    const text = "This is the selected reading voice. I will read your circuit explanation clearly.";
    setAnnouncement(text);
    play({ text, lang: "en" });
  }

  function changeReadingVoice(id: string) {
    audio.changeVoice(id);
    const upcoming = narration[(followIndex ?? -1) + 1];
    if (upcoming) prefetch({ text: upcoming.text, lang: "en" });
  }

  function changeRate(delta: number) {
    audio.changeRate(delta);
  }

  useEffect(() => {
    setFollowIndex(null);
    setAnnouncement("");
    setHighlightIds([]);
    setWaiting(false);
    pendingIndex.current = null;
    pausedSpeech.current = false;
    return () => {
      if (advanceTimer.current !== null) clearTimeout(advanceTimer.current);
      stop();
    };
  }, [stop, circuit.id, circuit.image_url, circuit.student_explanation?.text_sha256]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (shortcutsDisabled || isTypingTarget(e.target)) return;
      if (e.key === "1") setTab("overview");
      else if (e.key === "2") setTab("blocks");
      else if (e.key === "3") setTab("details");
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goTo((followIndex ?? -1) + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goTo((followIndex ?? 1) - 1);
      } else if (e.key === " ") {
        e.preventDefault();
        playPause();
      } else if (e.key === "r" || e.key === "R") {
        repeat();
      } else if (e.key === "w" || e.key === "W") {
        if (followIndex !== null) goTo(followIndex);
      } else if (e.key === "[") {
        changeRate(-RATE_STEP);
      } else if (e.key === "]") {
        changeRate(RATE_STEP);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });


  const diagram = pictureVisible && (
    <DiagramOverlay circuit={circuit} highlightIds={highlightIds} />
  );

  const nowSpeaking = (
    <section className={styles.nowSpeaking} aria-label={t("listener.nowSpeaking")}>
      <h2>{t("listener.nowSpeaking")}</h2>
      {audio.voiceUnavailable && (
        <p role="alert">
          Could not play the selected voice. Try Test voice or choose another reading voice.
        </p>
      )}
      <p className={styles.announcement} aria-live="polite" role="status">
        {announcement || t("listener.nowSpeaking.empty")}
      </p>
    </section>
  );

  return (
    <div ref={containerRef} className={`${styles.layout} ${flowLayout ? styles.flowLayout : ""}`}>
      {showBanner && status === "unreviewed" && (
        <p className={styles.banner} role="note">
          Machine-read, not yet checked by a teacher.
        </p>
      )}

      <div className={styles.columns}>
        <div className={styles.leftCol}>
          <div className={styles.readingTools}>
            {circuit.student_explanation && (
              <Button variant="primary" onClick={() => goTo(0, { andSpeak: true })}>Start reading</Button>
            )}
            <BrailleDownload circuit={circuit} />
          </div>
          <div className={styles.voiceField}>
            <label htmlFor={voiceSelectId}>Reading voice</label>
            <select id={voiceSelectId} value={audio.selectedVoiceId}
              onChange={(event) => changeReadingVoice(event.target.value)}
              disabled={audio.availableVoices.length === 0}>
              {audio.availableVoices.length === 0 && <option value="">Browser default</option>}
              {audio.availableVoices.map((voice) => (
                <option key={voiceId(voice)} value={voiceId(voice)}>{voice.name} ({voice.lang})</option>
              ))}
            </select>
            <Button variant="secondary" onClick={testVoice}>Test voice</Button>
          </div>
          {nowSpeaking}
          {(canSpeak || audio.availableVoices.some((voice) => voice.voiceURI?.startsWith("native:"))) && (
            <AudioBar
              className={styles.inlineAudio}
              playing={audio.playing || waiting}
              idleLabel={followIndex === null && !announcement ? "Play" : "Resume"}
              hideCaption
              caption={announcement || t("audio.idle")}
              onPlayPause={playPause}
              onRepeat={repeat}
              onSlower={() => changeRate(-RATE_STEP)}
              onFaster={() => changeRate(RATE_STEP)}
            />
          )}
          <section className={styles.follow} aria-label={t("listener.follow.title")}>
            <h2>{t("listener.follow.title")}</h2>
            <div className={styles.followButtons}>
              <Button
                variant="secondary"
                onClick={() => goTo((followIndex ?? 0) - 1, { andSpeak: audio.playing || waiting })}
                disabled={followIndex === null || followIndex === 0}
              >
                {t("listener.follow.previous")}
              </Button>
              <Button variant="primary" disabled={followIndex !== null && followIndex >= narration.length - 1} onClick={() => goTo((followIndex ?? -1) + 1, { andSpeak: audio.playing || waiting || followIndex === null })}>
                {followIndex === null ? t("listener.follow.start") : t("listener.follow.next")}
              </Button>
              <Button
                variant="secondary"
                onClick={() => followIndex !== null && goTo(followIndex)}
                disabled={followIndex === null}
              >
                {t("listener.follow.whereAmI")}
              </Button>
            </div>
          </section>
          <Tabs
            className={styles.tabs}
            label={t("listener.tabs.label")}
            value={tab}
            onValueChange={setTab}
            numberKeyShortcuts={!shortcutsDisabled}
            items={[
              {
                value: "overview",
                label: t("listener.tabs.overview"),
                shortcutKey: "1",
                content: (
                  <div className={styles.scrollPane}>
                    {!circuit.student_explanation && <><p>
                      <strong>What it contains.</strong> {contents}
                    </p>
                    <p>
                      <strong>What it may do.</strong> {purpose}
                    </p></>}
                    {circuit.explanation.layer1_overview.map((s, i) => (
                      <SentenceRow key={i} sentence={s} onShowSource={(s2) => setHighlightIds(s2.components)} />
                    ))}
                  </div>
                ),
              },
              {
                value: "blocks",
                label: t("listener.tabs.blocks"),
                shortcutKey: "2",
                content: (
                  <div className={styles.scrollPane}>
                    {circuit.explanation.layer2_blocks.map((s, i) => (
                      <SentenceRow key={i} sentence={s} onShowSource={(s2) => setHighlightIds(s2.components)} />
                    ))}
                  </div>
                ),
              },
              {
                value: "details",
                label: t("listener.tabs.details"),
                shortcutKey: "3",
                content: (
                  <div className={styles.scrollPane}>
                    {circuit.explanation.layer3_details.map((s, i) => (
                      <SentenceRow key={i} sentence={s} onShowSource={(s2) => setHighlightIds(s2.components)} />
                    ))}
                  </div>
                ),
              },
            ]}
          />


        </div>

        <div className={styles.rightCol}>
          <div className={styles.diagramHead}>
            <h2>{t("listener.diagram.title")}</h2>
            <div className={styles.diagramActions}>
              <Button variant="secondary" onClick={() => setLargerOpen(true)}>
                {t("listener.diagram.larger")}
              </Button>
              <Button variant="secondary" onClick={() => setPictureVisible((v) => !v)}>
                {pictureVisible ? t("listener.diagram.hide") : t("listener.diagram.show")}
              </Button>
            </div>
          </div>
          <div
            className={`${styles.diagramPane} ${flowLayout && !pictureVisible ? styles.hiddenDiagram : ""}`}
            tabIndex={0}
            role="group"
            aria-label={t("listener.diagram.title")}
          >
            {diagram}
          </div>
        </div>
      </div>

      <Dialog open={largerOpen} onOpenChange={setLargerOpen} title={t("listener.diagram.title")}>
        <DiagramOverlay circuit={circuit} highlightIds={highlightIds} />
      </Dialog>

      {explanationControls}
    </div>
  );
}
