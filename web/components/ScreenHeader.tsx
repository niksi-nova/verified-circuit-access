"use client";

import { Localized } from "@/lib/i18n/Localized";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrailleCell, DIVIDER_PATTERN } from "@/components/BrailleCell";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChevronLeftIcon, SettingsIcon } from "@/components/ui/icons";
import { useT } from "@/lib/i18n";
import styles from "./ScreenHeader.module.css";

/** Every screen is self-contained (no persistent global nav): this is
 * the one header shape each page assembles for itself, either as a
 * breadcrumb back to Home (brand + "/" + plain link — Home and
 * Library) or as a bordered back button next to the screen's own
 * title (every other screen). */
export interface ScreenBack {
  label: string;
  href?: string;
  onClick?: () => void;
}

export function ScreenHeader({
  brand = false,
  back,
  title,
  stamp,
  extra,
  compactPreferences = false,
}: {
  brand?: boolean;
  back?: ScreenBack;
  title?: ReactNode;
  stamp?: ReactNode;
  extra?: ReactNode;
  compactPreferences?: boolean;
}) {
  const t = useT();
  const pathname = usePathname();
  const preferences = (
    <div className={styles.right}>
      {extra}
      <LanguageSwitch />
      <label className={styles.themeField}>
        <span className={styles.themeLabel}>{t("theme.label")}</span>
        <ThemeToggle />
      </label>
    </div>
  );
  return <Localized>{(
    <header className={styles.header}>
      <div className={styles.left}>
        {brand && (
          <Link href="/" className={styles.brand}>
            <BrailleCell pattern={DIVIDER_PATTERN} />
            {t("brand.name")}
          </Link>
        )}
        {back && brand && back.href && (
          <>
            <span className={styles.separator} aria-hidden="true">
              /
            </span>
            <Link href={back.href} className={styles.breadcrumbLink}>
              {back.label}
            </Link>
          </>
        )}
        {back && !brand && back.href && (
          <Link href={back.href} className={styles.backButton}>
            <ChevronLeftIcon width={18} height={18} />
            {back.label}
          </Link>
        )}
        {back && !brand && !back.href && back.onClick && (
          <button type="button" onClick={back.onClick} className={styles.backButton}>
            <ChevronLeftIcon width={18} height={18} />
            {back.label}
          </button>
        )}
        {title && <h1 className={styles.title}>{title}</h1>}
        {stamp}
      </div>

      <div className={styles.tools}>
        <nav className={styles.navigation} aria-label="Circuit navigation">
          {pathname !== "/" && pathname !== "/try" && <Link href="/try" className={styles.breadcrumbLink}>Upload a circuit</Link>}
          {pathname !== "/" && pathname !== "/library" && <Link href="/library" className={styles.breadcrumbLink}>Library</Link>}
          <Link href="/settings" className={styles.settingsLink} aria-label="Settings" title="Settings">
            <SettingsIcon width={24} height={24} />
          </Link>
        </nav>
        {compactPreferences ? (
          <details className={styles.preferences}>
            <summary>Preferences</summary>
            {preferences}
          </details>
        ) : preferences}
      </div>
    </header>
  )}</Localized>;
}
