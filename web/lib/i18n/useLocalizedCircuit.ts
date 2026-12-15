"use client";

import { useEffect, useMemo, useState } from "react";
import type { BrailleOutput, Circuit } from "@/lib/types";
import { useI18n } from ".";
import { localizeSvg } from "./localizeSvg";
import { needsTranslation } from "./translate";

/** Derive localized presentation; never rewrite component IDs, nets, values or review evidence. */
export function useLocalizedCircuit(source: Circuit): Circuit {
  const { locale, text, requestTranslations } = useI18n();
  const sentences = useMemo(() => [
    ...Object.values(source.explanation).flat().map((sentence) => sentence.text),
    ...source.student_explanation?.sections.flatMap((section) => [section.title, ...section.sentences.map((sentence) => sentence.text)]) ?? [],
  ], [source]);
  useEffect(() => {
    if (locale === "kn") requestTranslations(sentences.filter((sentence) => needsTranslation(sentence, text(sentence))));
  }, [locale, sentences, text, requestTranslations]);
  const localized = useMemo(() => {
    if (locale === "en") return source;
    const explanation = Object.fromEntries(Object.entries(source.explanation).map(([layer, sentences]) => [layer,
      sentences.map((sentence) => ({ ...sentence, text: text(sentence.text) })),
    ])) as Circuit["explanation"];
    const sections = source.student_explanation?.sections.map((section) => ({ ...section,
      title: text(section.title), sentences: section.sentences.map((sentence) => ({ ...sentence, text: text(sentence.text) })),
    }));
    const student = source.student_explanation && sections ? { ...source.student_explanation, language: "kn" as const,
      sections, text: sections.map((section) => [section.title, ...section.sentences.map((sentence) => sentence.text)].join("\n")).join("\n\n"),
      text_sha256: `${source.student_explanation.text_sha256}:kn`,
    } : undefined;
    const tactile = source.tactile ? Object.fromEntries(Object.entries(source.tactile).map(([size, output]) => [size,
      { ...output, svg: localizeSvg(output.svg, text) },
    ])) as Circuit["tactile"] : undefined;
    return { ...source, explanation, student_explanation: student, tactile,
      components: source.components.map((component) => ({ ...component, flags: { ...component.flags,
        reasons: component.flags.reasons.map(text),
      } })), braille: null,
    };
  }, [locale, source, text]);
  const content = localized.student_explanation?.text ?? Object.values(localized.explanation).flat().map((sentence) => sentence.text).join("\n\n");
  const [braille, setBraille] = useState<{ content: string; output: BrailleOutput }>();
  useEffect(() => {
    if (locale !== "kn" || !content) return;
    const controller = new AbortController();
    void fetch("/api/localization/kannada/braille", { method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: content }),
    }).then(async (response) => { if (response.ok) setBraille({ content, output: await response.json() }); }).catch(() => {});
    return () => controller.abort();
  }, [locale, content]);
  return useMemo(() => locale === "kn" && braille?.content === content ? { ...localized, braille: braille.output } : localized,
    [locale, localized, braille, content]);
}
