"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Button } from "@/components/ui/Button";
import { CalculationResult, type SpiceResult } from "./Calculation";
import type { Circuit } from "@/lib/types";
import styles from "./Downloads.module.css";

const LAYER_LABELS: Record<string, string> = {
  layer1: "Overview (layer 1)",
  layer2: "Possible blocks (layer 2)",
  layer3: "Part-by-part detail (layer 3)",
  all: "All layers",
};

export function Downloads({
  textDownloads,
  circuit,
  calculation,
  onReview,
}: {
  textDownloads: Record<string, string>;
  circuit: Circuit;
  calculation?: SpiceResult;
  onReview: () => void;
}) {
  const [pageSize, setPageSize] = useState<"A4" | "Letter">("A4");
  const tactile = circuit.tactile?.[pageSize];
  const tactileUrl = tactile ? `data:image/svg+xml,${encodeURIComponent(tactile.svg)}` : "";
  const hasText = Object.keys(textDownloads).length > 0;

  return <Localized>{(
    <Tabs.Root defaultValue="text" className={styles.tabs}>
      <Tabs.List className={styles.cardGrid} aria-label="Downloads and other outputs">
        <Tabs.Trigger className={styles.card} value="text">
          <div className={styles.cardHead}>
            <h3>Text</h3>
            <span className={`${styles.badge} ${hasText ? styles.badgeOk : styles.badgeWarn}`}>
              {hasText ? "Available" : "Not run"}
            </span>
          </div>
          <p>Plain-language circuit summary and layered explanation text.</p>
        </Tabs.Trigger>

        <Tabs.Trigger className={styles.card} value="braille">
          <div className={styles.cardHead}>
            <h3>Braille file (.brf)</h3>
            <span className={`${styles.badge} ${circuit.braille ? styles.badgeWarn : styles.badgeNone}`}>
              {circuit.braille ? "Not proofread" : "Not run"}
            </span>
          </div>
          <p>Liblouis-formatted text — not proofread by a braille reader.</p>
        </Tabs.Trigger>

        <Tabs.Trigger className={styles.card} value="tactile">
          <div className={styles.cardHead}>
            <h3>Raised diagram (SVG)</h3>
            <span className={`${styles.badge} ${tactile ? styles.badgeWarn : styles.badgeNone}`}>
              {tactile ? "Not checked" : "Not run"}
            </span>
          </div>
          <p>Swell-paper SVG — not validated by a tactile-graphics expert.</p>
        </Tabs.Trigger>

        <Tabs.Trigger className={styles.card} value="ngspice">
          <div className={styles.cardHead}>
            <h3>Calculation</h3>
            <span className={`${styles.badge} ${calculation ? styles.badgeOk : styles.badgeNone}`}>
              {calculation ? "Teacher values" : "Not run"}
            </span>
          </div>
          <p>Step-by-step working from values entered by the teacher.</p>
        </Tabs.Trigger>
      </Tabs.List>

      <div className={styles.preview}>
        <Tabs.Content value="text" className={styles.tabContent}>
          {!hasText ? (
            <p className={styles.notRun}>not run</p>
          ) : (
            Object.entries(textDownloads).map(([layer, url]) => (
              <a key={layer} className={styles.downloadLink} href={url} download>
                {LAYER_LABELS[layer] ?? layer}
              </a>
            ))
          )}
        </Tabs.Content>

        <Tabs.Content value="braille" className={styles.tabContent}>
          {circuit.braille ? (
            <>
              <p>Liblouis table {circuit.braille.table}. This output is not proofread by a braille reader.</p>
              <a className={styles.downloadLink}
                href={`data:application/octet-stream,${encodeURIComponent(circuit.braille.brf)}`}
                download={`circuit-${circuit.id}.brf`}>
                Download BRF
              </a>
              {circuit.braille.pages.map((page, i) => (
                <figure className={styles.braillePage} key={i}>
                  <figcaption>Page {i + 1}</figcaption>
                  <pre>{page}</pre>
                </figure>
              ))}
            </>
          ) : <p className={styles.notRun}>not run</p>}
        </Tabs.Content>

        <Tabs.Content value="tactile" className={styles.tabContent}>
          {tactile ? (
            <>
              <p>This output is not validated by a tactile-graphics expert.</p>
              {tactile.kind === "connections" && (
                <p>Parts and connections. A clear wire layout could not be drawn for this circuit.</p>
              )}
              <label>Page size{" "}
                <select value={pageSize} onChange={(event) => setPageSize(event.target.value === "Letter" ? "Letter" : "A4")}>
                  <option>A4</option>
                  <option>Letter</option>
                </select>
              </label>{" "}
              <a className={styles.downloadLink} href={tactileUrl} download={`circuit-${circuit.id}-${pageSize}.svg`}>
                Download SVG
              </a>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.tactilePreview} src={tactileUrl}
                alt={tactile.kind === "connections" ? "Parts and connections listing" : "Raised circuit diagram and parts key"} />
            </>
          ) : <p className={styles.notRun}>not run</p>}
        </Tabs.Content>

        <Tabs.Content value="ngspice" className={styles.tabContent}>
          {calculation ? <CalculationResult result={calculation} /> : (
            <>
              <p className={styles.notRun}>not run</p>
              <Button variant="secondary" onClick={onReview}>Open teacher review to add values</Button>
            </>
          )}
        </Tabs.Content>
      </div>
    </Tabs.Root>
  )}</Localized>;
}
