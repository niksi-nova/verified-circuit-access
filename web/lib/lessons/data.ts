import fs from "node:fs";
import path from "node:path";
import { lessonsFileSchema, type Lesson, type LessonLevel } from "./schema";

const LESSONS_DIR = path.join(process.cwd(), "content", "lessons");

let cache: Lesson[] | null = null;

export function getAllLessons(): Lesson[] {
  if (cache) return cache;
  if (!fs.existsSync(LESSONS_DIR)) {
    cache = [];
    return cache;
  }
  const files = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const lessons: Lesson[] = [];
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(LESSONS_DIR, file), "utf-8"));
    const parsed = lessonsFileSchema.parse(raw);
    lessons.push(...parsed.lessons);
  }
  cache = lessons;
  return lessons;
}

export function getLesson(id: string): Lesson | undefined {
  return getAllLessons().find((lesson) => lesson.id === id);
}

export function getLessonsByLevel(level: LessonLevel): Lesson[] {
  return getAllLessons().filter((lesson) => lesson.level === level);
}

export const LEVEL_ORDER: LessonLevel[] = ["easy", "medium", "hard"];
