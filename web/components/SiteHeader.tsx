"use client";

import Link from "next/link";
import { BrailleCell, DIVIDER_PATTERN } from "@/components/BrailleCell";
import { EngineStatus } from "@/components/EngineStatus";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useT } from "@/lib/i18n";
import styles from "./SiteHeader.module.css";

export function SiteHeader() {
  const t = useT();
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand}>
        <BrailleCell pattern={DIVIDER_PATTERN} />
        {t("brand.name")}
      </Link>
      <nav className={styles.nav} aria-label="Primary">
        <Link href="/try">{t("nav.try")}</Link>
        <Link href="/library">{t("nav.library")}</Link>
        <Link href="/status">{t("nav.status")}</Link>
        <Link href="/about">{t("nav.about")}</Link>
        <Link href="/settings">{t("nav.settings")}</Link>
      </nav>
      <div className={styles.right}>
        <EngineStatus />
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </header>
  );
}
