
import { Localized } from "@/lib/i18n/Localized";
import Link from "next/link";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { getAllLessons } from "@/lib/lessons/data";
import type { LessonLevel } from "@/lib/lessons/schema";
import { LessonsList } from "./LessonsList";
import styles from "./page.module.css";

export default function LessonsPage() {
  const lessons = getAllLessons();
  const lessonsByLevel: Record<LessonLevel, typeof lessons> = {
    easy: lessons.filter((l) => l.level === "easy"),
    medium: lessons.filter((l) => l.level === "medium"),
    hard: lessons.filter((l) => l.level === "hard"),
  };

  return <Localized>{(
    <ScreenShell
      header={
        <ScreenHeader
          brand
          back={{ href: "/", label: "Home" }}
          extra={
            <Link href="/lessons/review" className={styles.teacherDesk}>
              Teacher desk
            </Link>
          }
        />
      }
    >
      <h1 className={styles.title}>Lessons</h1>
      <LessonsList lessonsByLevel={lessonsByLevel} />
    </ScreenShell>
  )}</Localized>;
}
