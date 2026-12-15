
import { Localized } from "@/lib/i18n/Localized";
import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { LessonScreen } from "@/components/lessons/LessonScreen";
import { getLesson } from "@/lib/lessons/data";

export default async function LessonPage({ params }: PageProps<"/lessons/[id]">) {
  const { id } = await params;
  const lesson = getLesson(id);
  if (!lesson) notFound();

  const figurePath = path.join(process.cwd(), "public", "figures", `${id}.png`);
  const figureSrc = fs.existsSync(figurePath) ? `/figures/${id}.png` : undefined;

  return <Localized>{<LessonScreen lesson={lesson} figureSrc={figureSrc} />}</Localized>;
}
