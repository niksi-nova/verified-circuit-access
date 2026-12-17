import { Localized } from "@/lib/i18n/Localized";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { LibraryList } from "@/components/LibraryList";
import { getAllCircuits } from "@/lib/data";
import { getAllLessons } from "@/lib/lessons/data";
import { LessonsList } from "@/app/lessons/LessonsList";
import type { LessonLevel } from "@/lib/lessons/schema";

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const query = await searchParams;
  const initialLevel = ["easy", "medium", "hard", "higher"].includes(String(query.level))
    ? query.level as LessonLevel | "higher" : "easy";
  const lessons = getAllLessons();
  const circuits = getAllCircuits();
  const summaries = circuits.map((c) => ({ id: c.id, componentCount: c.components.length, flaggedCount: c.flagged_count }));
  return <Localized>
    <ScreenShell header={<ScreenHeader brand back={{ href: "/", label: "Home" }} />}>
      <h1>Library</h1>
      <LessonsList initialLevel={initialLevel} lessonsByLevel={{
        easy: lessons.filter((l) => l.level === "easy"),
        medium: lessons.filter((l) => l.level === "medium"),
        hard: lessons.filter((l) => l.level === "hard"),
      }} higherCount={circuits.length} higherContent={<LibraryList circuits={summaries} embedded />} />
    </ScreenShell>
  </Localized>;
}
