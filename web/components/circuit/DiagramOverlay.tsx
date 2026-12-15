"use client";

import { Localized } from "@/lib/i18n/Localized";

import type { Circuit } from "@/lib/types";
import styles from "./DiagramOverlay.module.css";

/** Renders the original diagram with an overlay of detected component
 * boxes, each labelled with its part id — the same id used in the
 * spoken follow-the-wire text, so what is said always matches what is
 * shown. */
export function DiagramOverlay({
  circuit,
  highlightIds = [],
  onSelect,
}: {
  circuit: Circuit;
  highlightIds?: string[];
  onSelect?: (id: string) => void;
}) {
  const highlighted = new Set(highlightIds);
  const width = circuit.image_width ?? 1000;
  const height = circuit.image_height ?? 1000;

  return <Localized>{(
    <div className={styles.wrap}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={styles.image}
        src={circuit.image_url ?? `/data/images/${circuit.image}`}
        alt={`Original hand-drawn circuit diagram for circuit ${circuit.id}`}
        width={width}
        height={height}
      />
      <svg
        className={styles.overlay}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        {circuit.components
          .filter((c) => c.bbox)
          .map((c) => {
            const flagged = c.flags.level === "needs check";
            const isCurrent = highlighted.has(c.id);
            const fontSize = Math.max(14, Math.min(c.bbox!.width, c.bbox!.height) * 0.3);
            return <Localized key={c.id}>{(
              <g key={c.id}>
                <rect
                  x={c.bbox!.x}
                  y={c.bbox!.y}
                  width={c.bbox!.width}
                  height={c.bbox!.height}
                  className={`${styles.box} ${flagged ? styles.flagged : ""} ${
                    isCurrent ? styles.current : ""
                  }`}
                  onClick={onSelect ? () => onSelect(c.id) : undefined}
                >
                  <title>{`${c.id} — ${c.category}`}</title>
                </rect>
                <text
                  x={c.bbox!.x + 4}
                  y={c.bbox!.y + fontSize}
                  className={`${styles.label} ${isCurrent ? styles.labelCurrent : ""}`}
                  fontSize={fontSize}
                >
                  {circuit.confirmed_labels?.[c.id] ?? c.id}
                </text>
              </g>
            )}</Localized>;
          })}
      </svg>
    </div>
  )}</Localized>;
}
