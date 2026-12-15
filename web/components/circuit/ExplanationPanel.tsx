"use client";

import { useState } from "react";
import { api } from "@/lib/engine";
import type { Circuit } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import styles from "./ExplanationPanel.module.css";

export function ExplanationPanel({ circuit, review, onUpdate }: {
  circuit: Circuit; review: boolean; onUpdate: (circuit: Circuit) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [labels, setLabels] = useState<Record<string, string>>(() => Object.fromEntries(circuit.components.map((part) => [
    part.id, circuit.confirmed_labels?.[part.id] ?? circuit.label_candidates?.find((candidate) => candidate.component_id === part.id)?.label ?? "",
  ])));
  const run = circuit.image_url?.match(/^\/api\/runs\/([a-f0-9]{64})\/image/)?.[1];
  if (!run) return null;

  async function update(body: object) {
    setBusy(true);
    setError("");
    try {
      onUpdate(await api<Circuit>(`runs/${run}/explanation`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Explanation could not be updated.");
    } finally { setBusy(false); }
  }

  const student = circuit.student_explanation;
  return <section className={styles.panel} aria-label="Student explanation">
    <div className={styles.head}>
      <p>{student?.source === "gemini" ? "AI-arranged explanation; every statement is linked to the extracted circuit." : "Structured explanation from the extracted circuit."}</p>
      <Button variant="secondary" disabled={busy} onClick={() => update({})}>
        {busy ? "Preparing explanation…" : "Simplify explanation"}
      </Button>
    </div>
    <p className={styles.note}>The displayed explanation, read aloud, text download and braille use the same source. Circuit connections still need teacher review.</p>
    {student?.status === "fallback" && <p role="status">The AI service was unavailable or its response did not pass the fact checks. The grounded offline explanation is shown.</p>}
    {busy && <p role="status">Updating the student text and braille…</p>}
    {error && <p role="alert">{error}</p>}
    {review && <details>
      <summary>Confirm labels from the drawing</summary>
      <p>OCR suggestions are unconfirmed. Check each label against the scan before saving. Leave unreadable labels blank.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        void update({ labels: Object.fromEntries(Object.entries(labels).map(([id, label]) => [id, label.trim()]).filter(([, label]) => label)) });
      }}>
        <div className={styles.labels}>
          {circuit.components.map((part) => <label key={part.id}>
            {part.id}: {part.display_name ?? part.category}
            <input aria-label={`Drawing label for ${part.id}`} value={labels[part.id] ?? ""} maxLength={24}
              pattern="[A-Za-z][A-Za-z0-9_+\-]{0,23}" placeholder="For example M1" disabled={busy}
              onChange={(event) => setLabels((previous) => ({ ...previous, [part.id]: event.target.value }))} />
          </label>)}
        </div>
        <Button type="submit" variant="primary" disabled={busy}>Save checked labels</Button>
      </form>
    </details>}
  </section>;
}
