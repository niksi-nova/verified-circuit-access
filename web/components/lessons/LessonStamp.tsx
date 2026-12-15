
import { Localized } from "@/lib/i18n/Localized";
import type { LessonReview } from "@/lib/lessons/schema";
import { CheckIcon, DocumentIcon } from "@/components/ui/icons";
import styles from "./LessonStamp.module.css";

/** Lessons have their own trust stamp, deliberately distinct from the
 * circuit pipeline's "Machine-read" / "Teacher-confirmed" wording —
 * lessons are prepared material, not machine output, and must never
 * borrow that language. */
export function LessonStamp({ review }: { review: LessonReview }) {
  const checked = Boolean(review.english_reviewed_by && review.kannada_reviewed_by);
  return <Localized>{(
    <span className={`${styles.wrap} ${checked ? styles.checked : ""}`}>
      <span className={styles.stamp}>
        {checked ? <CheckIcon width={16} height={16} /> : <DocumentIcon width={16} height={16} />}
        Prepared lesson
      </span>
      <span className={styles.note}>
        {checked ? `Checked by ${review.english_reviewed_by}` : "Not yet checked by a teacher"}
      </span>
    </span>
  )}</Localized>;
}
