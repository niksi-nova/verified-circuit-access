"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Localized } from "@/lib/i18n/Localized";
import { useI18n } from "@/lib/i18n";
import styles from "./LessonDownloads.module.css";

export function LessonDownloads({ lessonId }: { lessonId: string }) {
  const { locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function downloadBraille() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}/braille?lang=${locale}`);
      if (!response.ok) throw new Error("Braille download is unavailable. Check that the local engine and Liblouis are running.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${lessonId}-${locale}.brf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Braille download is unavailable. Check that the local engine and Liblouis are running.");
    } finally { setBusy(false); }
  }
  return <Localized>
    <section className={styles.downloads} aria-label="Lesson downloads">
      <Button variant="secondary" disabled={busy} onClick={downloadBraille}>
        {busy ? "Preparing braille…" : "Download braille (.brf)"}
      </Button>
      <p>Includes the complete lesson, question and answer in the selected language.</p>
      {error && <p role="alert">{error}</p>}
    </section>
  </Localized>;
}
