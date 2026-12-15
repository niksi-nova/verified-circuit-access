#!/usr/bin/env node
// Validates web/content/lessons/*.json at build time. Fails (non-zero
// exit) on: a ref not in parts, empty en or kn text, a missing check,
// a duplicate id, or a shape mismatch against the schema. Also lists
// every lesson whose review fields are incomplete as "needs review"
// (not a failure — informational).
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LESSONS_DIR = path.join(__dirname, "..", "content", "lessons");

const bilingual = z.object({ en: z.string(), kn: z.string() });

const lessonSchema = z.object({
  id: z.string(),
  level: z.enum(["easy", "medium", "hard"]),
  title: bilingual,
  figure_ref: z.string(),
  figure_issues: z.array(z.string()),
  values: z.record(z.string(), z.number()).optional(),
  parts: z.array(z.object({ id: z.string(), name: bilingual })),
  steps: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["purpose", "parts", "follow", "detail"]),
      text: bilingual,
      refs: z.array(z.string()),
    }),
  ),
  check: z.object({ q: bilingual, a: bilingual }),
  review: z.object({
    english_reviewed_by: z.string().nullable(),
    kannada_reviewed_by: z.string().nullable(),
    figure_matched_by: z.string().nullable(),
  }),
});

const fileSchema = z.object({
  schema_version: z.number(),
  lessons: z.array(lessonSchema),
});

function lint(lessons, seenIds, problems) {
  for (const lesson of lessons) {
    if (seenIds.has(lesson.id)) problems.push(`${lesson.id}: duplicate lesson id`);
    seenIds.add(lesson.id);

    const partIds = new Set(lesson.parts.map((p) => p.id));
    for (const part of lesson.parts) {
      if (!part.name.en.trim()) problems.push(`${lesson.id}: part ${part.id} has empty en name`);
      if (!part.name.kn.trim()) problems.push(`${lesson.id}: part ${part.id} has empty kn name`);
    }
    if (!lesson.title.en.trim()) problems.push(`${lesson.id}: empty en title`);
    if (!lesson.title.kn.trim()) problems.push(`${lesson.id}: empty kn title`);

    for (const step of lesson.steps) {
      if (!step.text.en.trim()) problems.push(`${lesson.id}: step ${step.id} has empty en text`);
      if (!step.text.kn.trim()) problems.push(`${lesson.id}: step ${step.id} has empty kn text`);
      for (const ref of step.refs) {
        if (!partIds.has(ref)) problems.push(`${lesson.id}: step ${step.id} refs unknown part "${ref}"`);
      }
    }
    if (!lesson.check.q.en.trim() || !lesson.check.q.kn.trim()) {
      problems.push(`${lesson.id}: check question missing en or kn text`);
    }
    if (!lesson.check.a.en.trim() || !lesson.check.a.kn.trim()) {
      problems.push(`${lesson.id}: check answer missing en or kn text`);
    }
  }
}

function main() {
  const files = readdirSync(LESSONS_DIR).filter((f) => f.endsWith(".json")).sort();
  if (files.length === 0) {
    console.error(`No lesson files found in ${LESSONS_DIR}`);
    process.exit(1);
  }

  const problems = [];
  const needsReview = [];
  const seenIds = new Set();
  let totalLessons = 0;

  for (const file of files) {
    const filePath = path.join(LESSONS_DIR, file);
    const raw = JSON.parse(readFileSync(filePath, "utf-8"));
    const result = fileSchema.safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) {
        problems.push(`${file}: ${issue.path.join(".")}: ${issue.message}`);
      }
      continue;
    }
    const { lessons } = result.data;
    totalLessons += lessons.length;
    lint(lessons, seenIds, problems);
    for (const lesson of lessons) {
      if (!(lesson.review.english_reviewed_by && lesson.review.kannada_reviewed_by)) {
        needsReview.push(lesson.id);
      }
    }
  }

  console.log(`Checked ${totalLessons} lessons across ${files.length} files.`);
  if (needsReview.length > 0) {
    console.log(`\nNeeds review (${needsReview.length}):`);
    for (const id of needsReview) console.log(`  - ${id}`);
  }

  if (problems.length > 0) {
    console.error(`\nFAILED — ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  console.log("\nAll lessons valid.");
}

main();
