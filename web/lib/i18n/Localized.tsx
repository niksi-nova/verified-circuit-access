"use client";

import { Children, cloneElement, isValidElement, useEffect, useMemo, type ReactNode } from "react";
import { useI18n } from ".";
import { needsTranslation, normalizeText } from "./translate";

const TEXT_PROPS = new Set(["title", "alt", "placeholder", "aria-label", "aria-description", "label", "caption", "idleLabel", "description"]);

/** Translate React text and accessible labels during render, without changing DOM nodes,
 * event handlers, technical identifiers, input values or the underlying circuit graph. */
export function Localized({ children }: { children: ReactNode }) {
  const { locale, text, requestTranslations } = useI18n();
  const missing = new Set<string>();
  function translate(value: string) {
    const result = text(value);
    const normalized = normalizeText(value);
    if (locale === "kn" && needsTranslation(value, result) && /[A-Za-z]{3}/.test(normalized) && !/^[\w./:#@-]+$/.test(normalized)) missing.add(normalized);
    return result;
  }
  function visit(nodes: ReactNode): ReactNode {
    return Children.map(nodes, (node) => {
      if (typeof node === "string") return translate(node);
      if (!isValidElement<Record<string, unknown>>(node)) return node;
      // Preserve equations, file paths, raw JSON and source snippets verbatim.
      if (node.type === "code" || node.type === "pre" || node.type === "svg") return node;
      const props: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node.props)) {
        if (key === "children") props[key] = visit(value as ReactNode);
        else if (TEXT_PROPS.has(key) && typeof value === "string") props[key] = translate(value);
      }
      return cloneElement(node, props);
    });
  }
  const translated = visit(children);
  const pending = [...missing].sort().join("\n");
  const sources = useMemo(() => pending ? pending.split("\n") : [], [pending]);
  useEffect(() => { if (locale === "kn" && sources.length) requestTranslations(sources); }, [locale, sources, requestTranslations]);
  return <>{translated}</>;
}
