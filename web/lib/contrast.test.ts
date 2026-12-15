import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { THEMES } from "./theme";

const CSS_PATH = path.join(__dirname, "..", "app", "globals.css");
const css = readFileSync(CSS_PATH, "utf-8");

const HEX = /^#[0-9a-fA-F]{3,6}$/;

/** Parses `:root` / `:root[data-theme="x"]` blocks out of globals.css and
 * resolves single-level var(--x) references, so this test reads the real
 * token values instead of duplicating them. */
function parseThemeBlocks(source: string): Map<string, Record<string, string>> {
  const blocks = new Map<string, Record<string, string>>();
  const blockPattern = /:root(?:\[data-theme="([^"]+)"\])?(?:,\s*:root\[data-theme="([^"]+)"\])?\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = blockPattern.exec(source))) {
    const names = [match[1], match[2]].filter((n): n is string => Boolean(n));
    const key = names.length > 0 ? names[0] : "default";
    const body = match[3];
    const props: Record<string, string> = {};
    for (const decl of body.split(";")) {
      const propMatch = decl.match(/\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/);
      if (propMatch) props[propMatch[1]] = propMatch[2].trim();
    }
    if (!blocks.has(key)) blocks.set(key, {});
    Object.assign(blocks.get(key)!, props);
  }
  return blocks;
}

function resolve(value: string, props: Record<string, string>): string {
  let current = value;
  for (let i = 0; i < 5 && !HEX.test(current); i += 1) {
    const varMatch = current.match(/^var\((--[\w-]+)\)$/);
    if (!varMatch) break;
    current = props[varMatch[1]] ?? current;
  }
  return current;
}

const blocks = parseThemeBlocks(css);
const defaults = blocks.get("default") ?? {};

function tokensForTheme(theme: string): Record<string, string> {
  const merged = { ...defaults, ...(blocks.get(theme) ?? {}) };
  const resolved: Record<string, string> = {};
  for (const [key, value] of Object.entries(merged)) {
    resolved[key] = resolve(value, merged);
  }
  return resolved;
}

describe("theme contrast (WCAG AAA)", () => {
  const results: string[] = [];

  for (const theme of THEMES) {
    const tokens = tokensForTheme(theme);

    it(`${theme}: body text on background is >= 7:1`, () => {
      const ratio = contrastRatio(tokens["--color-ink"], tokens["--color-bg"]);
      results.push(`${theme} text/bg: ${ratio.toFixed(2)}:1`);
      expect(ratio).toBeGreaterThanOrEqual(7);
    });

    it(`${theme}: muted text on background is >= 7:1`, () => {
      const ratio = contrastRatio(tokens["--color-ink-muted"], tokens["--color-bg"]);
      results.push(`${theme} muted/bg: ${ratio.toFixed(2)}:1`);
      expect(ratio).toBeGreaterThanOrEqual(7);
    });

    it(`${theme}: accent on background is >= 4.5:1 (large text / controls)`, () => {
      const ratio = contrastRatio(tokens["--color-accent"], tokens["--color-bg"]);
      results.push(`${theme} accent/bg: ${ratio.toFixed(2)}:1`);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("prints the computed ratios", () => {
    console.log(results.join("\n"));
    expect(results.length).toBeGreaterThan(0);
  });
});
