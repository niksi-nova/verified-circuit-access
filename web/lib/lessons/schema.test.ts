import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lessonsFileSchema, lintLessons } from "./schema";

const LESSONS_DIR = path.join(__dirname, "..", "..", "content", "lessons");

function loadAllLessons() {
  const files = readdirSync(LESSONS_DIR).filter((f) => f.endsWith(".json")).sort();
  const lessons = files.flatMap((file) => {
    const raw = JSON.parse(readFileSync(path.join(LESSONS_DIR, file), "utf-8"));
    return lessonsFileSchema.parse(raw).lessons;
  });
  return { files, lessons };
}

describe("lesson content files", () => {
  it("parse against the schema with no shape errors", () => {
    expect(() => loadAllLessons()).not.toThrow();
  });

  it("have no duplicate ids, missing refs, or empty en/kn text", () => {
    const { lessons } = loadAllLessons();
    const problems = lintLessons(lessons);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  it("has exactly 5 easy, 10 medium and 5 hard lessons", () => {
    const { lessons } = loadAllLessons();
    const counts = { easy: 0, medium: 0, hard: 0 };
    for (const lesson of lessons) counts[lesson.level] += 1;
    expect(counts).toEqual({ easy: 5, medium: 10, hard: 5 });
  });
});

describe("lintLessons", () => {
  it("fails a ref that does not name a real part", () => {
    const problems = lintLessons([
      {
        id: "x",
        level: "easy",
        title: { en: "T", kn: "T" },
        figure_ref: "f",
        figure_issues: [],
        parts: [{ id: "a", name: { en: "A", kn: "A" } }],
        steps: [{ id: "s", kind: "purpose", text: { en: "E", kn: "K" }, refs: ["missing"] }],
        check: { q: { en: "Q", kn: "Q" }, a: { en: "A", kn: "A" } },
        review: { english_reviewed_by: null, kannada_reviewed_by: null, figure_matched_by: null },
      },
    ]);
    expect(problems.some((p) => p.includes('refs unknown part "missing"'))).toBe(true);
  });

  it("fails empty en or kn text", () => {
    const problems = lintLessons([
      {
        id: "x",
        level: "easy",
        title: { en: "T", kn: "" },
        figure_ref: "f",
        figure_issues: [],
        parts: [],
        steps: [],
        check: { q: { en: "Q", kn: "Q" }, a: { en: "", kn: "A" } },
        review: { english_reviewed_by: null, kannada_reviewed_by: null, figure_matched_by: null },
      },
    ]);
    expect(problems).toContain("x: empty kn title");
    expect(problems).toContain("x: check answer missing en or kn text");
  });

  it("fails a duplicate id", () => {
    const lesson = {
      id: "dup",
      level: "easy" as const,
      title: { en: "T", kn: "T" },
      figure_ref: "f",
      figure_issues: [],
      parts: [],
      steps: [],
      check: { q: { en: "Q", kn: "Q" }, a: { en: "A", kn: "A" } },
      review: { english_reviewed_by: null, kannada_reviewed_by: null, figure_matched_by: null },
    };
    const problems = lintLessons([lesson, lesson]);
    expect(problems).toContain("dup: duplicate lesson id");
  });
});
