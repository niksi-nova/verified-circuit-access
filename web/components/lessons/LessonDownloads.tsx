"use client";

import { useState, useId } from "react";
import { Button } from "@/components/ui/Button";
import { Localized } from "@/lib/i18n/Localized";
import { useI18n } from "@/lib/i18n";
import styles from "./LessonDownloads.module.css";

export function LessonDownloads({ lessonId }: { lessonId: string }) {
  const { locale } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState("A4");
  const sizeId = useId();
  const [error, setError] = useState("");
  async function download(format: "braille" | "tactile") {
    setBusy(format);
    setError("");
    try {
      const response = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}/${format}?lang=${locale}&page_size=${pageSize}`);
      if (!response.ok) throw new Error("Lesson download is unavailable. Check that the local engine and Liblouis are running.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = format === "braille" ? `${lessonId}-${locale}.brf` : `${lessonId}-${locale}-${pageSize}-tactile.zip`;
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Lesson download is unavailable. Check that the local engine and Liblouis are running.");
    } finally { setBusy(null); }
  }
  return <Localized>
    <section className={styles.downloads} aria-label="Lesson downloads">
      <Button variant="secondary" disabled={busy !== null} onClick={() => download("braille")}>
        {busy === "braille" ? "Preparing braille…" : "Download braille (.brf)"}
      </Button>
      <label htmlFor={sizeId}>Page size</label>
      <select id={sizeId} value={pageSize} onChange={(event) => setPageSize(event.target.value)}>
        <option value="A4">A4</option><option value="Letter">Letter</option>
      </select>
      <Button variant="secondary" disabled={busy !== null} onClick={() => download("tactile")}>
        {busy === "tactile" ? "Preparing diagram…" : "Download tactile diagram (.zip)"}
      </Button>
      <p>Diagram bundle includes a tactile SVG and braille parts key. Print at 100% scale.</p>
      <p>Includes the complete lesson, question and answer in the selected language.</p>
      {error && <p role="alert">{error}</p>}
    </section>
  </Localized>;
}
