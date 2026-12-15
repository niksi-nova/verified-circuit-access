import type { ReactNode } from "react";
import styles from "./ScreenShell.module.css";

/** The one-viewport-per-screen shell every screen uses: header, a
 * flexible main region (its content manages its own internal scroll
 * where needed), and an optional footer — all within exactly 100dvh,
 * no page scroll, matching "one task per screen" in the design system. */
export function ScreenShell({
  header,
  footer,
  narrow = false,
  children,
}: {
  header: ReactNode;
  footer?: ReactNode;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.shell} ${narrow ? styles.narrow : ""}`}>
      {header}
      <div className={styles.main}>{children}</div>
      {footer}
    </div>
  );
}
