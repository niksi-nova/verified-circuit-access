"use client";

import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { useT } from "@/lib/i18n";
import styles from "./ModeToggle.module.css";

export type Mode = "reader" | "review" | "downloads";

export function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const t = useT();
  return (
    <ToggleGroup.Root
      className={styles.group}
      type="single"
      value={mode}
      onValueChange={(v) => v && onChange(v as Mode)}
      aria-label="Mode"
    >
      <ToggleGroup.Item className={styles.item} value="reader">
        {t("mode.reader")}
      </ToggleGroup.Item>
      <ToggleGroup.Item className={styles.item} value="review">
        {t("mode.review")}
      </ToggleGroup.Item>
      <ToggleGroup.Item className={styles.item} value="downloads">
        {t("mode.downloads")}
      </ToggleGroup.Item>
    </ToggleGroup.Root>
  );
}
