import { z } from "zod";

const bilingual = z.object({
  en: z.string(),
  kn: z.string(),
});

const partSchema = z.object({
  id: z.string(),
  name: bilingual,
});

const stepKind = z.enum(["purpose", "parts", "follow", "detail"]);

const stepSchema = z.object({
  id: z.string(),
  kind: stepKind,
  text: bilingual,
  refs: z.array(z.string()),
});

const checkSchema = z.object({
  q: bilingual,
  a: bilingual,
});

const reviewSchema = z.object({
  english_reviewed_by: z.string().nullable(),
  kannada_reviewed_by: z.string().nullable(),
  figure_matched_by: z.string().nullable(),
});

export const lessonSchema = z.object({
  id: z.string(),
  level: z.enum(["easy", "medium", "hard"]),
  title: bilingual,
  figure_ref: z.string(),
  figure_issues: z.array(z.string()),
  values: z.record(z.string(), z.number()).optional(),
  parts: z.array(partSchema),
  steps: z.array(stepSchema),
  check: checkSchema,
  review: reviewSchema,
});

export const lessonsFileSchema = z.object({
  schema_version: z.number(),
  lessons: z.array(lessonSchema),
});

export type BilingualText = z.infer<typeof bilingual>;
export type LessonPart = z.infer<typeof partSchema>;
export type LessonStep = z.infer<typeof stepSchema>;
export type LessonCheck = z.infer<typeof checkSchema>;
export type LessonReview = z.infer<typeof reviewSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type LessonsFile = z.infer<typeof lessonsFileSchema>;
export type LessonLevel = Lesson["level"];

/** Cross-field checks zod's shape validation can't express: every ref
 * must name a real part, text must be non-empty in both languages, a
 * check must be present (zod already requires the fields — this also
 * rejects blank strings), and ids must be unique within a lesson set
 * and across the whole corpus. Returns one message per problem found;
 * an empty array means the lesson set is valid. */
export function lintLessons(lessons: Lesson[]): string[] {
  const problems: string[] = [];
  const seenIds = new Set<string>();

  for (const lesson of lessons) {
    if (seenIds.has(lesson.id)) {
      problems.push(`${lesson.id}: duplicate lesson id`);
    }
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
        if (!partIds.has(ref)) {
          problems.push(`${lesson.id}: step ${step.id} refs unknown part "${ref}"`);
        }
      }
    }

    if (!lesson.check.q.en.trim() || !lesson.check.q.kn.trim()) {
      problems.push(`${lesson.id}: check question missing en or kn text`);
    }
    if (!lesson.check.a.en.trim() || !lesson.check.a.kn.trim()) {
      problems.push(`${lesson.id}: check answer missing en or kn text`);
    }
  }

  return problems;
}

/** Lessons whose review is incomplete — shown as "needs review" by the
 * validation script, and the basis for the "Not yet checked by a
 * teacher" vs. "Checked by <name>" stamp in the UI. */
export function needsReview(lesson: Lesson): boolean {
  return !(lesson.review.english_reviewed_by && lesson.review.kannada_reviewed_by);
}
