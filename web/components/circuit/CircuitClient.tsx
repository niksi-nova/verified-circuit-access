"use client";

import { useEffect, useState } from "react";
import { ControlsPanel, type LineSpacing, type TextSize } from "@/components/circuit/ControlsPanel";
import { Calculation, type SpiceResult } from "@/components/circuit/Calculation";
import { Downloads } from "@/components/circuit/Downloads";
import { ModeToggle, type Mode } from "@/components/circuit/ModeToggle";
import { ReaderMode } from "@/components/circuit/ReaderMode";
import { ReviewMode } from "@/components/circuit/ReviewMode";
import { ShortcutsDialog } from "@/components/circuit/ShortcutsDialog";
import { StatusStamp } from "@/components/StatusStamp";
import { areShortcutsDisabled, setShortcutsDisabled } from "@/lib/shortcuts";
import { deriveStatus, loadReview } from "@/lib/reviewState";
import { useHeaderHeight } from "@/lib/useHeaderHeight";
import type { Circuit } from "@/lib/types";
import styles from "./CircuitClient.module.css";

export function CircuitClient({
  circuit,
  textDownloads,
  embedded = false,
  verifierNote,
}: {
  circuit: Circuit;
  textDownloads: Record<string, string>;
  embedded?: boolean;
  verifierNote: string;
}) {
  const [calculation, setCalculation] = useState<SpiceResult>();
  const [mode, setMode] = useState<Mode>("reader");
  const [textSize, setTextSize] = useState<TextSize>("normal");
  const [lineSpacing, setLineSpacing] = useState<LineSpacing>("normal");
  const [shortcutsOff, setShortcutsOff] = useState(false);
  const [shortcutsDialogOpen, setShortcutsDialogOpen] = useState(false);
  const [status, setStatus] = useState<"unreviewed" | "needs-check" | "teacher-confirmed">(
    "unreviewed",
  );

  useEffect(() => {
    // localStorage is browser-only; sync once after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setShortcutsOff(areShortcutsDisabled(window.localStorage));
    const review = loadReview(circuit.id, window.localStorage);
    setStatus(deriveStatus(circuit.flagged_count, review));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [circuit.id, circuit.flagged_count]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "?" && !shortcutsOff) {
        setShortcutsDialogOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcutsOff]);

  function updateShortcutsOff(disabled: boolean) {
    setShortcutsOff(disabled);
    setShortcutsDisabled(disabled, window.localStorage);
  }

  const Heading = embedded ? "h3" : "h1";
  // The listener (reader) screen is the one view that must fit a single
  // viewport with no page scroll; review and downloads scroll normally.
  const fitViewport = mode === "reader" && !embedded;
  useHeaderHeight();

  return (
    <div className={`${styles.wrap} ${fitViewport ? styles.fitViewport : ""}`}>
      <div className={styles.head}>
        <Heading>
          Circuit {circuit.id} <StatusStamp status={status} />
        </Heading>
        <ModeToggle mode={mode} onChange={setMode} />
      </div>

      <ControlsPanel
        textSize={textSize}
        onTextSize={setTextSize}
        lineSpacing={lineSpacing}
        onLineSpacing={setLineSpacing}
        shortcutsDisabled={shortcutsOff}
        onShortcutsDisabled={updateShortcutsOff}
        onOpenShortcuts={() => setShortcutsDialogOpen(true)}
      />
      <ShortcutsDialog open={shortcutsDialogOpen} onOpenChange={setShortcutsDialogOpen} />

      <div className={fitViewport ? styles.fitBody : undefined}>
        {mode === "reader" ? (
          <ReaderMode
            circuit={circuit}
            status={status}
            textSize={textSize}
            lineSpacing={lineSpacing}
            shortcutsDisabled={shortcutsOff}
            showBanner={!embedded}
          />
        ) : mode === "review" ? (
          <>
            <Calculation circuit={circuit} result={calculation} onResult={setCalculation} />
            <ReviewMode circuit={circuit} />
          </>
        ) : (
          <>
            <button type="button" className={styles.shortcutsLink} onClick={() => setShortcutsDialogOpen(true)}>
              Keyboard shortcuts
            </button>
            <Downloads
              circuit={circuit}
              textDownloads={textDownloads}
              calculation={calculation}
              onReview={() => setMode("review")}
            />
            <p
              style={{
                color: "var(--color-ink-muted)",
                fontSize: "0.8rem",
                marginTop: "var(--space-lg)",
              }}
            >
              {verifierNote}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
