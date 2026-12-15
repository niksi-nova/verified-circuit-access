
import { Localized } from "@/lib/i18n/Localized";
import type { ReactNode } from "react";
import styles from "./ScreenShell.module.css";

/** The one-viewport-per-screen shell every screen uses: header, a
 * flexible main region (its content manages its own internal scroll
 * where needed), and an optional footer — all within exactly 100dvh,
 * no page scroll. Set scrollable for flows whose content grows beyond a viewport. */
export function ScreenShell({
  header,
  footer,
  narrow = false,
  scrollable = false,
  children,
}: {
  header: ReactNode;
  footer?: ReactNode;
  narrow?: boolean;
  scrollable?: boolean;
  children: ReactNode;
}) {
  return <Localized>{(
    <div className={`${styles.shell} ${narrow ? styles.narrow : ""} ${scrollable ? styles.scrollable : ""}`}>
      {header}
      <div className={styles.main}>{children}</div>
      {footer}
    </div>
  )}</Localized>;
}
