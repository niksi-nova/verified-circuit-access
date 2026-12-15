import Link from "next/link";
import { CircuitTraceBackground } from "@/components/ui/CircuitTraceBackground";
import { LibraryIcon, SettingsIcon, UploadIcon } from "@/components/ui/icons";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <div className={styles.wrap}>
      <section className={styles.hero}>
        <CircuitTraceBackground />
        <div className={styles.heroContent}>
          <h1>Read a circuit diagram</h1>
          <p className={styles.intro}>
            Braille Press turns circuit images into plain-language explanations for blind
            and low-vision students, with a review view for teachers.
          </p>
          <Link className={styles.primary} href="/try">
            Try it
          </Link>
        </div>
      </section>

      <section className={styles.cards} aria-label="Shortcuts">
        <Link href="/try" className={styles.card}>
          <UploadIcon className={styles.cardIcon} width={32} height={32} />
          <h2>Add a circuit</h2>
          <p>Upload or drag in a circuit image and read the machine-read explanation.</p>
        </Link>
        <Link href="/library" className={styles.card}>
          <LibraryIcon className={styles.cardIcon} width={32} height={32} />
          <h2>Library</h2>
          <p>Browse every circuit that has been read so far, filterable by review status.</p>
        </Link>
        <Link href="/settings" className={styles.card}>
          <SettingsIcon className={styles.cardIcon} width={32} height={32} />
          <h2>Settings</h2>
          <p>Adjust theme, text size, spacing, voice and reading support.</p>
        </Link>
      </section>

      <section className={styles.startHere} aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <ol className={styles.steps}>
          <li>Add a circuit image.</li>
          <li>The machine reads the parts and their connections.</li>
          <li>A teacher checks the reading and can sign off.</li>
          <li>
            The student reads, hears or feels it. Use text, read-aloud, or the
            braille and raised-diagram outputs when available.
          </li>
        </ol>
      </section>
    </div>
  );
}
