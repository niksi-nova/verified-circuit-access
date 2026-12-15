"use client";

import { Localized } from "@/lib/i18n/Localized";

import * as RadixTabs from "@radix-ui/react-tabs";
import { useEffect } from "react";
import type { ReactNode } from "react";
import styles from "./Tabs.module.css";

export interface TabItem {
  value: string;
  label: ReactNode;
  /** Single digit shown as the shortcut hint and bound as a key handler
   * when `numberKeyShortcuts` is enabled on the parent Tabs. */
  shortcutKey?: string;
  content: ReactNode;
}

/** Accessible tablist, optionally switchable with number keys (1/2/3 by
 * convention) in addition to the usual arrow-key roving tabindex Radix
 * already provides. Shortcuts are ignored while typing in a form field. */
export function Tabs({
  items,
  value,
  onValueChange,
  label,
  numberKeyShortcuts = false,
  className,
}: {
  items: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  numberKeyShortcuts?: boolean;
  className?: string;
}) {
  useEffect(() => {
    if (!numberKeyShortcuts) return undefined;
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      const match = items.find((item) => item.shortcutKey === event.key);
      if (match) onValueChange(match.value);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [items, numberKeyShortcuts, onValueChange]);

  return <Localized>{(
    <RadixTabs.Root value={value} onValueChange={onValueChange} className={`${styles.root} ${className ?? ""}`}>
      <RadixTabs.List className={styles.list} aria-label={label}>
        {items.map((item) => (
          <RadixTabs.Trigger key={item.value} value={item.value} className={styles.trigger}>
            {item.label}
            {item.shortcutKey ? <span className={styles.key}>{item.shortcutKey}</span> : null}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className={styles.content}>
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  )}</Localized>;
}
