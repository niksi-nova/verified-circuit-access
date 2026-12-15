import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lessonsFileSchema } from "./schema";

const LESSONS_DIR = path.join(__dirname, "..", "..", "content", "lessons");

const BANNED_WORDS = ["hardcoded", "demo", "mock", "sample", "ai"];

function loadAllLessons() {
  const files = readdirSync(LESSONS_DIR).filter((f) => f.endsWith(".json")).sort();
  return files.flatMap((file) => {
    const raw = JSON.parse(readFileSync(path.join(LESSONS_DIR, file), "utf-8"));
    return lessonsFileSchema.parse(raw).lessons;
  });
}

/** Whole-word match only — "ai" must never match inside "said",
 * "contains", "explain", etc. */
function containsBannedWord(text: string): string | null {
  const lower = text.toLowerCase();
  for (const word of BANNED_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, "i");
    if (re.test(lower)) return word;
  }
  return null;
}

describe("lesson content has en and kn for every step", () => {
  const lessons = loadAllLessons();

  it.each(lessons.map((l) => [l.id, l] as const))("%s", (_id, lesson) => {
    expect(lesson.title.en.trim().length).toBeGreaterThan(0);
    expect(lesson.title.kn.trim().length).toBeGreaterThan(0);
    for (const step of lesson.steps) {
      expect(step.text.en.trim().length, `${lesson.id} step ${step.id} en`).toBeGreaterThan(0);
      expect(step.text.kn.trim().length, `${lesson.id} step ${step.id} kn`).toBeGreaterThan(0);
    }
    expect(lesson.check.q.en.trim().length).toBeGreaterThan(0);
    expect(lesson.check.q.kn.trim().length).toBeGreaterThan(0);
    expect(lesson.check.a.en.trim().length).toBeGreaterThan(0);
    expect(lesson.check.a.kn.trim().length).toBeGreaterThan(0);
    for (const part of lesson.parts) {
      expect(part.name.en.trim().length, `${lesson.id} part ${part.id} en`).toBeGreaterThan(0);
      expect(part.name.kn.trim().length, `${lesson.id} part ${part.id} kn`).toBeGreaterThan(0);
    }
  });
});

describe("no banned words anywhere in lesson text", () => {
  const lessons = loadAllLessons();

  it("checks title, part names, step text and check Q&A in both languages", () => {
    const hits: string[] = [];
    for (const lesson of lessons) {
      const fields: Array<[string, string]> = [
        [`${lesson.id} title.en`, lesson.title.en],
        [`${lesson.id} title.kn`, lesson.title.kn],
        [`${lesson.id} check.q.en`, lesson.check.q.en],
        [`${lesson.id} check.a.en`, lesson.check.a.en],
      ];
      for (const part of lesson.parts) {
        fields.push([`${lesson.id} part ${part.id}.en`, part.name.en]);
      }
      for (const step of lesson.steps) {
        fields.push([`${lesson.id} step ${step.id}.en`, step.text.en]);
      }
      for (const [label, text] of fields) {
        const word = containsBannedWord(text);
        if (word) hits.push(`${label} contains banned word "${word}": ${text}`);
      }
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });
});
