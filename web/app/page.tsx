
import { Localized } from "@/lib/i18n/Localized";
import Link from "next/link";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { DocumentIcon, LibraryIcon, SettingsIcon, UploadIcon, ChevronRightIcon } from "@/components/ui/icons";
import styles from "./page.module.css";

const CARDS = [
  {
    href: "/try",
    icon: UploadIcon,
    tone: "accent" as const,
    tag: "Student",
    title: "Add a circuit",
    description: "Upload or drag in a circuit image and read the machine-read explanation.",
  },
  {
    href: "/library",
    icon: LibraryIcon,
    tone: "secondary" as const,
    tag: "Library",
    title: "Browse the library",
    description: "Every circuit read so far, filterable by review status.",
  },
  {
    href: "/lessons",
    icon: DocumentIcon,
    tone: "success" as const,
    tag: "Lessons",
    title: "Lessons",
    description: "Prepared physics lessons with spoken layers, grouped by level.",
  },
  {
    href: "/settings",
    icon: SettingsIcon,
    tone: "neutral" as const,
    tag: "Preferences",
    title: "Settings",
    description: "Adjust theme, text size, spacing, voice and reading support.",
  },
];

export default function HomePage() {
  return <Localized>{(
    <div className={styles.home}>
      <ScreenShell header={<ScreenHeader brand />}>
        <div className={styles.main}>
          <section className={styles.hero}>
            <h1>Read a circuit diagram</h1>
            <p className={styles.intro}>
              Braille Press turns circuit images into plain-language explanations for blind
              and low-vision students, with a review view for teachers.
            </p>
            <div aria-hidden="true" className={styles.divider}>
              <span className={styles.dividerDot} />
              <span className={styles.dividerLine} />
              <span className={styles.dividerRing} />
              <span className={styles.dividerLineLong} />
            </div>
          </section>

          <nav aria-label="Primary destinations" className={styles.cards}>
            {CARDS.map(({ href, icon: Icon, tone, tag, title, description }) => (
              <Link key={href} href={href} className={`${styles.card} ${styles[tone]}`}>
                <div className={styles.cardTop}>
                  <span className={styles.cardIcon}>
                    <Icon width={26} height={26} />
                  </span>
                  <span className={styles.cardTag}>{tag}</span>
                </div>
                <div className={styles.cardBody}>
                  <h2>{title}</h2>
                  <p>{description}</p>
                </div>
                <div className={styles.cardFooter}>
                  <span>Open</span>
                  <ChevronRightIcon width={20} height={20} />
                </div>
              </Link>
            ))}
          </nav>
        </div>
      </ScreenShell>
    </div>
  )}</Localized>;
}
