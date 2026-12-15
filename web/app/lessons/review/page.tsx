
import { Localized } from "@/lib/i18n/Localized";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { getAllLessons } from "@/lib/lessons/data";
import { needsReview } from "@/lib/lessons/schema";
import styles from "./page.module.css";

/** Teacher-only screen. figure_ref and figure_issues are never shown
 * anywhere in the student-facing UI — this is the one place they are
 * surfaced, for a teacher checking lesson figures against the
 * textbook before sign-off. */
export default function LessonsReviewPage() {
  const lessons = getAllLessons();

  return <Localized>{(
    <ScreenShell header={<ScreenHeader back={{ href: "/lessons", label: "Lessons" }} title="Teacher desk" />}>
      <ul className={styles.list} tabIndex={0} aria-label="Lessons needing figure review">

        {lessons.map((lesson) => (
          <li key={lesson.id} className={styles.card}>
            <div className={styles.cardHead}>
              <h2>{lesson.title.en}</h2>
              <span className={styles.level}>{lesson.level}</span>
              {needsReview(lesson) && <span className={styles.reviewBadge}>Needs review</span>}
            </div>
            {lesson.figure_issues.length > 0 ? (
              <ul className={styles.issues}>
                {lesson.figure_issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.none}>No figure issues noted.</p>
            )}
          </li>
        ))}
      </ul>
    </ScreenShell>
  )}</Localized>;
}
