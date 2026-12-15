import { describe, expect, it } from "vitest";
import { localizeSvg } from "./localizeSvg";
import { translateText } from "./translate";

describe("Kannada localization", () => {
  it("keeps English unchanged and translates the offline interface", () => {
    expect(translateText("Home", "en")).toBe("Home");
    expect(translateText("Home", "kn")).toBe("ಮುಖಪುಟ");
    expect(translateText("Start reading", "kn")).toBe("ಓದಲು ಪ್ರಾರಂಭಿಸಿ");
  });
  it("preserves IDs, quantities and terminal associations in a connection list", () => {
    const source = "The Pos terminal of the upper-left resistor (C5) connects to net 1, shared with the Gate terminal of the lower-centre N-channel transistor (C3); the Drain terminal of the lower-right N-channel transistor (C6).";
    const translated = translateText(source, "kn");
    expect(translated).toContain("C3) ಭಾಗದ ಗೇಟ್ ತುದಿ");
    expect(translated).toContain("C6) ಭಾಗದ ಡ್ರೇನ್ ತುದಿ");
    expect(translated.match(/C\d+/g)).toEqual(source.match(/C\d+/g));
    expect(translated).toContain("ಸಂಪರ್ಕ ಜಾಲ 1");
  });
  it("preserves uncertainty", () => {
    expect(translateText("A supply connection was not identified. It may still be present in the drawing; ask a teacher to check.", "kn")).toContain("ಗುರುತಿಸಲಾಗಿಲ್ಲ");
  });
});

it("localizes tactile labels without changing geometry or IDs", () => {
  const original = '<svg xmlns="http://www.w3.org/2000/svg"><text x="10" y="20">Circuit 015</text><text x="10" y="40">C1 10 Ω</text><path id="C1" d="M0 0L10 20"/></svg>';
  const svg = localizeSvg(original, (text) => translateText(text, "kn"));
  expect(svg).toContain("ಪರಿಪಥ 015");
  expect(svg).toContain("C1 10 Ω");
  expect(svg).toContain('d="M0 0L10 20"');
  expect(svg).toContain('id="C1"');
});
