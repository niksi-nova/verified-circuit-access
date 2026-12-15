import type { Lesson } from "./schema";

export type PlaybackItemKind = "purpose" | "parts" | "follow" | "follow-ref" | "detail" | "check-question";

export interface PlaybackItem {
  kind: PlaybackItemKind;
  /** The step this item came from (for tab lookup); absent for the
   * synthetic check-question item. */
  stepId?: string;
  /** Parts to highlight while this item is current. */
  refs: string[];
  text: { en: string; kn: string };
}

/** Builds the single linear narration queue for a lesson: purpose,
 * parts, the follow step's own narrative, then one item per part it
 * refers to (so "Next" steps through and announces each named part —
 * matching parts[].name exactly), then every detail step, ending at
 * the check question. The check answer is deliberately NOT part of
 * this queue — it is only reached by an explicit reveal action. */
export function buildPlaybackQueue(lesson: Lesson): PlaybackItem[] {
  const items: PlaybackItem[] = [];
  const partNames = new Map(lesson.parts.map((p) => [p.id, p.name]));

  for (const step of lesson.steps) {
    if (step.kind === "purpose" || step.kind === "parts" || step.kind === "detail") {
      items.push({ kind: step.kind, stepId: step.id, refs: step.refs, text: step.text });
    } else if (step.kind === "follow") {
      items.push({ kind: "follow", stepId: step.id, refs: step.refs, text: step.text });
      for (const ref of step.refs) {
        const name = partNames.get(ref);
        if (name) items.push({ kind: "follow-ref", stepId: step.id, refs: [ref], text: name });
      }
    }
  }

  items.push({ kind: "check-question", refs: [], text: lesson.check.q });
  return items;
}

export type LayerTab = "overview" | "blocks" | "details";

/** Big picture = purpose + parts, Main blocks = follow (+ its ref
 * steps), Every part = details. Used both to render each tab's static
 * text and to jump the playback cursor when a tab is selected. */
export function tabForItem(kind: PlaybackItemKind): LayerTab | null {
  switch (kind) {
    case "purpose":
    case "parts":
      return "overview";
    case "follow":
    case "follow-ref":
      return "blocks";
    case "detail":
      return "details";
    default:
      return null;
  }
}

export function firstIndexForTab(items: PlaybackItem[], tab: LayerTab): number {
  const index = items.findIndex((item) => tabForItem(item.kind) === tab);
  return index === -1 ? 0 : index;
}
