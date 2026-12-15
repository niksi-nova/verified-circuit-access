"use client";

import { Localized } from "@/lib/i18n/Localized";

import { Dialog } from "@/components/ui/Dialog";
import { LISTENER_SHORTCUTS } from "./shortcuts";
import styles from "./ShortcutsDialog.module.css";

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return <Localized>{(
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts">
      <table className={styles.table}>
        <caption className="visually-hidden">Keyboard shortcuts reference</caption>
        <thead>
          <tr>
            <th scope="col">Key</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {LISTENER_SHORTCUTS.map(([key, desc]) => (
            <tr key={key}>
              <td>
                <kbd>{key}</kbd>
              </td>
              <td>{desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Shortcuts never fire while typing in a text field, and can be turned off
        entirely in Settings.
      </p>
    </Dialog>
  )}</Localized>;
}
