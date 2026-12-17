"use client";

import { Localized } from "@/lib/i18n/Localized";

import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { LessonStamp } from "@/components/lessons/LessonStamp";
import { LessonReader } from "@/components/lessons/LessonReader";
import { useI18n } from "@/lib/i18n";
import { localize } from "@/lib/lessons/localize";
import type { Lesson } from "@/lib/lessons/schema";

export function LessonScreen({
  lesson,
  figureSrc,
}: {
  lesson: Lesson;
  figureSrc?: string;
}) {
  const { locale } = useI18n();
  const title = localize(lesson.title, locale).text;
  const purpose = lesson.steps.find((s) => s.kind === "purpose");
  const figureAlt = purpose ? localize(purpose.text, locale).text : title;

  return <Localized>{(
    <ScreenShell
      header={
        <ScreenHeader
          back={{ href: `/library?level=${lesson.level}`, label: "Library" }}
          title={title}
          stamp={<LessonStamp review={lesson.review} />}
        />
      }
    >
      <LessonReader lesson={lesson} figureSrc={figureSrc} figureAlt={figureAlt} />
    </ScreenShell>
  )}</Localized>;
}
