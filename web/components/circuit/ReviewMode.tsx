"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useEffect, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { DiagramOverlay } from "@/components/circuit/DiagramOverlay";
import { Button } from "@/components/ui/Button";
import { CheckIcon, FlagIcon } from "@/components/ui/icons";
import switchStyles from "@/components/ui/Switch.module.css";
import { plainName } from "@/lib/plainNames";
import {
  loadReview,
  saveReview,
  setComponentDecision,
  signOff,
  type CircuitReview,
} from "@/lib/reviewState";
import type { Circuit } from "@/lib/types";
import styles from "./ReviewMode.module.css";

export function ReviewMode({ circuit }: { circuit: Circuit }) {
  const [review, setReview] = useState<CircuitReview>({ signedOff: false, components: {} });
  const [evaluationVisible, setEvaluationVisible] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteOpenFor, setNoteOpenFor] = useState<string | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);

  useEffect(() => {
    // localStorage is browser-only; sync once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReview(loadReview(circuit.id, window.localStorage));
  }, [circuit.id]);

  const flagged = circuit.components.filter((c) => c.flags.level === "needs check");
  const rest = circuit.components.filter((c) => c.flags.level !== "needs check");
  const unflaggedCount = circuit.components.length - flagged.length;

  function confirm(id: string) {
    setReview(setComponentDecision(circuit.id, id, "confirmed", undefined, window.localStorage));
    setNoteOpenFor(null);
  }

  function markWrong(id: string) {
    const note = noteDrafts[id]?.trim();
    setReview(setComponentDecision(circuit.id, id, "wrong", note, window.localStorage));
    setNoteOpenFor(null);
  }

  function doSignOff() {
    setReview(signOff(circuit.id, window.localStorage));
  }

  function unsign() {
    const next = { ...review, signedOff: false, signedOffAt: undefined };
    saveReview(circuit.id, next, window.localStorage);
    setReview(next);
  }

  const evaluation = circuit.evaluation;
  const trueErrorSet = new Set(evaluation?.true_error_component_ids);
  const flaggedSet = new Set(flagged.map((c) => c.id));
  const missedErrors = evaluation?.true_error_component_ids.filter((id) => !flaggedSet.has(id));

  return <Localized>{(
    <div className={styles.layout}>
      <section className={styles.diagramPane} aria-hidden="true">
        <div className={styles.diagramHead}>
          <span>Textbook scan &amp; overlay boxes</span>
          <span className={styles.diagramTag}>Circuit {circuit.id}</span>
        </div>
        <div className={styles.diagramBody}>
          <DiagramOverlay
            circuit={circuit}
            highlightIds={highlightIds}
            onSelect={(id) => setHighlightIds([id])}
          />
        </div>
        <div className={styles.legend}>
          <span>Dashed: Needs check</span>
          <span>Solid: Not flagged</span>
        </div>
      </section>

      <section className={styles.partsPane} aria-labelledby="parts-to-review-heading">
        <h2 id="parts-to-review-heading" className="visually-hidden">
          Parts to review
        </h2>
        <div className={styles.countsBar}>
          <p aria-live="polite" className={styles.counts}>
            {flagged.length} need a check, {unflaggedCount} not flagged
          </p>
          <span className={styles.hint}>Flagged parts shown first · Tab or Up/Down</span>
        </div>

        <ul className={styles.list}>
          {flagged.length === 0 && (
            <li className={styles.emptyNote}>No parts were flagged. This does not confirm that the circuit is correct.</li>
          )}
          {flagged.map((c) => {
            const decision = review.components[c.id];
            const noteOpen = noteOpenFor === c.id;
            return <Localized key={c.id}>{(
              <li
                key={c.id}
                className={`${styles.part} ${styles.flaggedPart}`}
                onFocus={() => setHighlightIds([c.id])}
                onMouseEnter={() => setHighlightIds([c.id])}
              >
                <div className={styles.partHead}>
                  <div className={styles.partTitle}>
                    <span className={styles.idChip}>{c.id}</span>
                    <h3>{plainName(c.category)}</h3>
                    <span className={`${styles.badge} ${styles.badgeFlagged}`}>
                      <FlagIcon width={16} height={16} />
                      Needs check
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <Button variant="success" onClick={() => confirm(c.id)}>
                      Confirm
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setNoteOpenFor(noteOpen ? null : c.id)}
                    >
                      Mark wrong with note
                    </Button>
                  </div>
                </div>
                {c.flags.reasons.length > 0 && (
                  <p className={styles.reason}>Reason: {c.flags.reasons[0]}</p>
                )}
                {c.flags.reasons.length > 1 && (
                  <ul className={styles.reasons}>
                    {c.flags.reasons.slice(1).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
                {noteOpen && (
                  <div className={styles.noteRow}>
                    <input
                      className={styles.noteInput}
                      placeholder="Type correction note for students…"
                      value={noteDrafts[c.id] ?? ""}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      aria-label={`Correction note for ${c.id}`}
                    />
                    <Button variant="primary" onClick={() => markWrong(c.id)}>
                      Save note
                    </Button>
                  </div>
                )}
                {decision && (
                  <span className={styles.decision}>
                    saved: {decision.decision}
                    {decision.note ? ` — "${decision.note}"` : ""}
                  </span>
                )}
              </li>
            )}</Localized>;
          })}

          {rest.map((c) => (
            <li
              key={c.id}
              className={styles.confirmedRow}
              onFocus={() => setHighlightIds([c.id])}
              onMouseEnter={() => setHighlightIds([c.id])}
            >
              <div className={styles.partTitle}>
                <span className={styles.idChip}>{c.id}</span>
                <h3>{plainName(c.category)}</h3>
              </div>
              <span className={`${styles.badge} ${styles.badgeOk}`}>
                <CheckIcon width={16} height={16} />
                Not flagged
              </span>
            </li>
          ))}
        </ul>

        {evaluation && (
          <div className={switchStyles.group}>
            <label htmlFor="evaluation-toggle">
              Evaluation view (research only) — not available for new circuits
            </label>
            <Switch.Root
              id="evaluation-toggle"
              className={switchStyles.switchRoot}
              checked={evaluationVisible}
              onCheckedChange={setEvaluationVisible}
            >
              <Switch.Thumb className={switchStyles.switchThumb} />
            </Switch.Root>
          </div>
        )}

        {evaluation && evaluationVisible && (
          <section className={styles.evaluationPanel} aria-label="Evaluation view">
            <span className={styles.evalLabel}>Evaluation only — ground truth</span>
            <h3>How this circuit actually scored</h3>
            <ul>
              <li>NED: {evaluation.ned} (lower bound {evaluation.ned_lower_bound})</li>
              <li>Netlist exactly right: {evaluation.graph_isomorphic ? "yes" : "no"}</li>
              <li>Connection precision / recall: {evaluation.connection_precision} / {evaluation.connection_recall}</li>
              <li>Real errors: {evaluation.true_error_count}</li>
            </ul>
            <p>
              Flagged parts that are real errors:{" "}
              {flagged.filter((c) => trueErrorSet.has(c.id)).map((c) => c.id).join(", ") || "none"}
            </p>
            <p>
              Flagged parts that are not real errors (false positives):{" "}
              {flagged.filter((c) => !trueErrorSet.has(c.id)).map((c) => c.id).join(", ") || "none"}
            </p>
            <p>
              Real errors that were not flagged (missed):{" "}
              {missedErrors?.join(", ") || "none"}
            </p>
            <p>{evaluation.note}</p>
          </section>
        )}

        <div className={styles.signOff}>
          {review.signedOff ? (
            <>
              <p>
                Signed off {review.signedOffAt ? `on ${new Date(review.signedOffAt).toLocaleString()}` : ""}.
              </p>
              <Button variant="secondary" onClick={unsign}>
                Undo sign-off
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={doSignOff}>
              <CheckIcon width={20} height={20} />
              Sign off and publish to students
            </Button>
          )}
        </div>
        <p className={styles.storageNote}>
          Decisions and sign-off are saved in this browser only. The netlist itself is
          never edited here — these are notes only.
        </p>
      </section>
    </div>
  )}</Localized>;
}
