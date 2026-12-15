import { describe, expect, it } from "vitest";
import { chooseNarrationVoice } from "./narrationVoices";

function voice(name: string, lang: string, voiceURI = name) {
  return { name, lang, voiceURI, default: false, localService: true } as SpeechSynthesisVoice;
}

describe("narration voices", () => {
  it("prefers Samantha over the first regional English voice", () => {
    const voices = [voice("Rishi", "en-IN"), voice("Samantha", "en-US")];
    expect(chooseNarrationVoice(voices, "en-IN")).toBe(voices[1]);
  });

  it("prefers the enhanced version and honours an explicit selection", () => {
    const voices = [voice("Samantha", "en-US", "basic"), voice("Samantha (Enhanced)", "en-US", "enhanced")];
    expect(chooseNarrationVoice(voices, "en-IN")).toBe(voices[1]);
    expect(chooseNarrationVoice(voices, "en-IN", "basic")).toBe(voices[0]);
  });

  it("keeps voices in the requested language even when a saved choice belongs to another language", () => {
    const voices = [voice("Samantha", "en-US"), voice("Kannada", "kn-IN")];
    expect(chooseNarrationVoice(voices, "kn-IN", "Samantha")).toBe(voices[1]);
    expect(chooseNarrationVoice(voices, "fr-FR")).toBeUndefined();
  });
});
