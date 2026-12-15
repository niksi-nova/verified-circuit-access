import catalogJson from "./messages/catalog.kn.json";

const catalog: Record<string, string> = catalogJson;
export const normalizeText = (text: string) => text.replace(/\s+/g, " ").trim();
export const hasCatalogText = (text: string) => Object.hasOwn(catalog, normalizeText(text));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templates = Object.entries(catalog).filter(([source]) => /\{\d+\}/.test(source))
  .sort(([a], [b]) => b.length - a.length).map(([source, target]) => {
    const slots: string[] = [];
    const pattern = escape(source).replace(/\\\{(\d+)\\\}/g, (_, slot) => { slots.push(slot); return "(.+?)"; });
    return { pattern: new RegExp(`^${pattern}$`), target, slots };
  });
const fragments = Object.keys(catalog).filter((key) => !/[{}.!?:;]/.test(key)).sort((a, b) => b.length - a.length);
const fragmentPattern = new RegExp(`(?<![A-Za-z])(?:${fragments.map(escape).join("|")})(?![A-Za-z])`, "g");

/** Closed templates keep all connection IDs and values intact; unknown prose is never guessed. */
export function translateText(text: string, locale: "en" | "kn", extra: Record<string, string> = {}, depth = 0): string {
  if (locale === "en" || !/[A-Za-z]/.test(text)) return text;
  const normalized = normalizeText(text);
  const translated = extra[normalized] ?? catalog[normalized];
  if (translated) return text.replace(normalized, translated);
  if (depth >= 12) return text;
  if (depth > 0) {
    for (const separator of ["; ", ", "]) {
      if (normalized.includes(separator)) return normalized.split(separator).map((part) => translateText(part, locale, extra, depth + 1)).join(separator);
    }
  }
  for (const { pattern, target, slots } of templates) {
    const match = normalized.match(pattern);
    if (match) return target.replace(/\{(\d+)\}/g, (_, slot) => translateText(match[slots.indexOf(slot) + 1] ?? `{${slot}}`, locale, extra, depth + 1));
  }
  for (const separator of ["; ", ", "]) {
    if (normalized.includes(separator)) return normalized.split(separator).map((part) => translateText(part, locale, extra, depth + 1)).join(separator);
  }
  return text.replace(fragmentPattern, (fragment) => catalog[fragment]);
}

export function needsTranslation(source: string, result: string): boolean {
  if (hasCatalogText(source)) return false;
  const residual = result.replace(/\b(?:In[NP]?|Out[NP]?|[A-Z][A-Za-z_]*\d+|[A-Z]{2,}|ngspice|Liblouis|Atkinson Hyperlegible|Lexend|OpenDyslexic)\b/g, "");
  return /[A-Za-z]{2,}/.test(residual);
}
