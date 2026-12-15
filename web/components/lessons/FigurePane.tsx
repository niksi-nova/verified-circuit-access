"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import styles from "./FigurePane.module.css";

/** Entirely optional: only rendered by the caller when the figure file
 * actually exists on disk (checked server-side). Never shows
 * figure_ref or figure_issues — this is image only, built for a
 * sighted user following along, with alt text from the lesson's own
 * step text so it still has a meaningful accessible name. */
export function FigurePane({ src, alt }: { src: string; alt: string }) {
  const [visible, setVisible] = useState(true);

  return <Localized>{(
    <div className={styles.pane}>
      <div className={styles.head}>
        <h2>Diagram</h2>
        <Button variant="secondary" onClick={() => setVisible((v) => !v)}>
          {visible ? "Hide picture" : "Show picture"}
        </Button>
      </div>
      {visible && (
        <div className={styles.body}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} />
        </div>
      )}
    </div>
  )}</Localized>;
}
