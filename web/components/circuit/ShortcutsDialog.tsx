"use client";

import { Dialog } from "@/components/ui/Dialog";
import styles from "./ShortcutsDialog.module.css";

const SHORTCUTS: Array<[string, string]> = [
  ["1 / 2 / 3", "Open the overview / blocks / details section"],
  ["Right arrow, Down arrow", "Follow the wire: next component"],
  ["Left arrow, Up arrow", "Follow the wire: previous component"],
  ["?", "Open this list"],
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts">
      <dl className={styles.list}>
        {SHORTCUTS.map(([key, desc]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{desc}</dd>
          </div>
        ))}
      </dl>
      <p>
        Shortcuts never fire while typing in a text field, and can be turned off
        entirely in the controls panel.
      </p>
    </Dialog>
  );
}
