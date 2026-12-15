"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioBar } from "@/components/ui/AudioBar";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Tabs } from "@/components/ui/Tabs";
import { DiagramOverlay } from "@/components/circuit/DiagramOverlay";
import { summarizeCircuit } from "@/lib/circuitSummary";
import { followTheWireOrder } from "@/lib/followTheWire";
import { useT } from "@/lib/i18n";
import { plainName } from "@/lib/plainNames";
import { isTypingTarget } from "@/lib/shortcuts";
import {
  cancelSpeech,
  isSpeaking,
  pauseSpeech,
  resumeSpeech,
  speak,
  speechSupported,
} from "@/lib/speech";
import type { Circuit, ExplanationSentence, ReviewStatus } from "@/lib/types";
import styles from "./ReaderMode.module.css";

const RATE_STEP = 0.25;
const MIN_RATE = 0.5;
const MAX_RATE = 2;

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
  const status = comp.flags.level === "needs check" ? "needs a check" : "no concern";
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
}: {
  circuit: Circuit;
  status: ReviewStatus;
  shortcutsDisabled: boolean;
  showBanner?: boolean;
  flowLayout?: boolean;
}) {
  const t = useT();
  const [tab, setTab] = useState("overview");
  const [followIndex, setFollowIndex] = useState<number | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [pictureVisible, setPictureVisible] = useState(true);
  const [largerOpen, setLargerOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [canSpeak, setCanSpeak] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // speechSynthesis is browser-only; avoid an SSR/client markup mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanSpeak(speechSupported());
  }, []);

  useEffect(() => {
    // Collapse the picture by default on narrow screens so "Now speaking"
    // and "Follow the wire" are visible without scrolling.
    if (window.matchMedia("(max-width: 760px)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPictureVisible(false);
    }
  }, []);

  const { contents, purpose } = summarizeCircuit(circuit);
  const order = useMemo(() => followTheWireOrder(circuit), [circuit]);

  const goTo = useCallback(
    (index: number, { andSpeak = false }: { andSpeak?: boolean } = {}) => {
      const clamped = Math.max(0, Math.min(order.length - 1, index));
      setFollowIndex(clamped);
      const id = order[clamped];
      setHighlightIds([id]);
      const text = `Step ${clamped + 1} of ${order.length}. ${describeStep(circuit, id)}`;
      setAnnouncement(text);
      if (andSpeak && canSpeak) {
        speak(text, { rate, onEnd: () => setPlaying(false) });
        setPlaying(true);
      }
    },
    [circuit, order, canSpeak, rate],
  );

  function playPause() {
    if (!canSpeak) return;
    if (playing) {
      pauseSpeech();
      setPlaying(false);
      return;
    }
    if (isSpeaking()) {
      resumeSpeech();
      setPlaying(true);
      return;
    }
    const text = announcement || (followIndex === null ? describeStep(circuit, order[0]) : "");
    if (followIndex === null) goTo(0, { andSpeak: true });
    else {
      speak(text, { rate, onEnd: () => setPlaying(false) });
      setPlaying(true);
    }
  }

  function repeat() {
    if (!canSpeak || !announcement) return;
    speak(announcement, { rate, onEnd: () => setPlaying(false) });
    setPlaying(true);
  }

  function changeRate(delta: number) {
    const next = Math.min(MAX_RATE, Math.max(MIN_RATE, rate + delta));
    setRate(next);
    if (canSpeak && announcement) {
      speak(announcement, { rate: next, onEnd: () => setPlaying(false) });
      setPlaying(true);
    }
  }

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

  useEffect(() => () => cancelSpeech(), []);

  const diagram = pictureVisible && (
    <DiagramOverlay circuit={circuit} highlightIds={highlightIds} />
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
                    <p>
                      <strong>What it contains.</strong> {contents}
                    </p>
                    <p>
                      <strong>What it may do.</strong> {purpose}
                    </p>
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

          <section className={styles.nowSpeaking} aria-label={t("listener.nowSpeaking")}>
            <h2>{t("listener.nowSpeaking")}</h2>
            <p className={styles.announcement} aria-live="polite" role="status">
              {announcement || t("listener.nowSpeaking.empty")}
            </p>
          </section>

          <section className={styles.follow} aria-label={t("listener.follow.title")}>
            <h2>{t("listener.follow.title")}</h2>
            <div className={styles.followButtons}>
              <Button
                variant="secondary"
                onClick={() => goTo((followIndex ?? 0) - 1)}
                disabled={followIndex === null || followIndex === 0}
              >
                {t("listener.follow.previous")}
              </Button>
              <Button variant="primary" onClick={() => goTo((followIndex ?? -1) + 1)}>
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

      {canSpeak && (
        <AudioBar
          className={flowLayout ? styles.inlineAudio : undefined}
          playing={playing}
          caption={announcement || t("audio.idle")}
          onPlayPause={playPause}
          onRepeat={repeat}
          onSlower={() => changeRate(-RATE_STEP)}
          onFaster={() => changeRate(RATE_STEP)}
        />
      )}
    </div>
  );
}
