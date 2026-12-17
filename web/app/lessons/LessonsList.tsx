"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Tabs } from "@/components/ui/Tabs";
import { LessonStamp } from "@/components/lessons/LessonStamp";
import { useI18n } from "@/lib/i18n";
import { localize } from "@/lib/lessons/localize";
import type { Lesson, LessonLevel } from "@/lib/lessons/schema";
import styles from "./LessonsList.module.css";

const LEVEL_LABELS: Record<LessonLevel, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export function LessonsList({ lessonsByLevel, higherContent, higherCount = 0, initialLevel = "easy" }: {
  lessonsByLevel: Record<LessonLevel, Lesson[]>; higherContent?: ReactNode; higherCount?: number; initialLevel?: LessonLevel | "higher";
}) {
  const [level, setLevel] = useState<LessonLevel | "higher">(initialLevel);
  const { locale } = useI18n();
  const levels: LessonLevel[] = ["easy", "medium", "hard"];

  return <Localized>{(
    <div className={styles.wrap}>
      <Tabs
        className={styles.levelTabs}
        label="Lesson level"
        value={level}
        onValueChange={(v) => {
          setLevel(v as LessonLevel | "higher");
          if (higherContent) {
            const url = new URL(window.location.href);
            url.searchParams.set("level", v);
            window.history.replaceState(null, "", url);
          }
        }}
        items={[...levels.map((lvl) => ({
          value: lvl,
          label: `${LEVEL_LABELS[lvl]} ${lessonsByLevel[lvl].length}`,
          content:
            lessonsByLevel[lvl].length === 0 ? (
              <p className={styles.empty}>No lessons at this level yet.</p>
            ) : (
              <ul className={styles.list}>
                {lessonsByLevel[lvl].map((lesson) => (
                  <li key={lesson.id}>
                    <Link href={`/lessons/${lesson.id}`} className={styles.row}>
                      <span className={styles.title}>{localize(lesson.title, locale).text}</span>
                      <LessonStamp review={lesson.review} />
                    </Link>
                  </li>
                ))}
              </ul>
            ),
        })), ...(higherContent ? [{ value: "higher", label: `Higher-level circuits ${higherCount}`, content: higherContent }] : [])]}
      />
    </div>
  )}</Localized>;
}
