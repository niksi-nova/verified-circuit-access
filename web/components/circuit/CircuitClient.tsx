"use client";

import { useLocalizedCircuit } from "@/lib/i18n/useLocalizedCircuit";
import { useI18n } from "@/lib/i18n";
import { Localized } from "@/lib/i18n/Localized";

import { useEffect, useRef, useState } from "react";
import { ExplanationPanel } from "@/components/circuit/ExplanationPanel";
import { Calculation, type SpiceResult } from "@/components/circuit/Calculation";
import { Downloads } from "@/components/circuit/Downloads";
import { ModeToggle, type Mode } from "@/components/circuit/ModeToggle";
import { ReaderMode } from "@/components/circuit/ReaderMode";
import { ReviewMode } from "@/components/circuit/ReviewMode";
import { ShortcutsDialog } from "@/components/circuit/ShortcutsDialog";
import { ScreenHeader, type ScreenBack } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { LISTENER_SHORTCUTS } from "@/components/circuit/shortcuts";
import { StatusStamp } from "@/components/StatusStamp";
import { Button } from "@/components/ui/Button";
import { areShortcutsDisabled } from "@/lib/shortcuts";
import { deriveStatus, loadReview } from "@/lib/reviewState";
import type { Circuit } from "@/lib/types";
import styles from "./CircuitClient.module.css";

export function CircuitClient({
  circuit: initialCircuit,
  textDownloads,
  embedded = false,
  verifierNote,
}: {
  circuit: Circuit;
  textDownloads: Record<string, string>;
  embedded?: boolean;
  verifierNote: string;
}) {
  const [sourceCircuit, setCircuit] = useState(initialCircuit);
  const circuit = useLocalizedCircuit(sourceCircuit);
  const { locale } = useI18n();
  const localizedDownloads = locale === "en" ? textDownloads : Object.fromEntries([
    ...Object.entries(circuit.explanation).map(([, sentences], index) => [`layer${index + 1}`, sentences.map((sentence) => sentence.text).join("\n\n")]),
    ["all", circuit.student_explanation?.text ?? Object.values(circuit.explanation).flat().map((sentence) => sentence.text).join("\n\n")],
  ].map(([layer, content]) => [layer, `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`]));
  const initialRevision = `${initialCircuit.id}:${initialCircuit.image_url ?? ""}:${initialCircuit.student_explanation?.text_sha256 ?? ""}`;
  const previousRevision = useRef(initialRevision);
  useEffect(() => {
    if (previousRevision.current === initialRevision) return;
    previousRevision.current = initialRevision;
    setCircuit(initialCircuit);
  }, [initialCircuit, initialRevision]);
  const [calculation, setCalculation] = useState<SpiceResult>();
  const [mode, setMode] = useState<Mode>("reader");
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

  const content = (
    <>
      <ShortcutsDialog open={shortcutsDialogOpen} onOpenChange={setShortcutsDialogOpen} />
      {mode === "reader" ? (
        <ReaderMode
          circuit={circuit}
          status={status}
          shortcutsDisabled={shortcutsOff}
          showBanner={!embedded}
          flowLayout={embedded}
          explanationControls={<ExplanationPanel circuit={circuit} review={false} onUpdate={setCircuit} />}
        />
      ) : mode === "review" ? (
        <div className={styles.scrollBody}>
          <Calculation circuit={circuit} result={calculation} onResult={setCalculation} />
          <ReviewMode circuit={circuit} />
        </div>
      ) : (
        <div className={styles.downloadsLayout}>
          <div className={styles.downloadsMain}>
            <Downloads
              circuit={circuit}
              textDownloads={localizedDownloads}
              calculation={calculation}
              onReview={() => setMode("review")}
            />
            <p className={styles.verifierNote}>{verifierNote}</p>
          </div>
          <aside className={styles.shortcutsPane} aria-label="Keyboard shortcuts">
            <h2>Keyboard shortcuts</h2>
            <table className={styles.shortcutsTable}>
              <thead>
                <tr>
                  <th scope="col">Key</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {LISTENER_SHORTCUTS.map(([key, desc]) => (
                  <tr key={key}>
                    <td>
                      <kbd>{key}</kbd>
                    </td>
                    <td>{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </aside>
        </div>
      )}
      {mode !== "reader" && (
        <ExplanationPanel circuit={circuit} review={mode === "review"} onUpdate={setCircuit} />
      )}
    </>
  );

  if (embedded) {
    return <Localized>{(
      <div className={styles.embedded}>
        <div className={styles.embeddedHead}>
          <h3>
            Circuit {circuit.id} <StatusStamp status={status} />
          </h3>
          <ModeToggle mode={mode} onChange={setMode} />
        </div>
        {content}
      </div>
    )}</Localized>;
  }

  const back: ScreenBack =
    mode === "reader"
      ? { href: "/library?level=higher", label: "Library" }
      : { onClick: () => setMode("reader"), label: "Listener" };

  const title = mode === "review" ? `Teacher review: Circuit ${circuit.id}` : mode === "downloads" ? "Output formats" : `Circuit ${circuit.id}`;

  return <Localized>{(
    <ScreenShell
      header={
        <ScreenHeader
          back={back}
          title={title}
          stamp={<StatusStamp status={status} />}
          extra={
            <>
              <ModeToggle mode={mode} onChange={setMode} />
              <Button variant="secondary" onClick={() => setShortcutsDialogOpen(true)}>
                Hear shortcuts
              </Button>
            </>
          }
        />
      }
    >
      {content}
    </ScreenShell>
  )}</Localized>;
}
