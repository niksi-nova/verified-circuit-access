import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Circuit } from "@/lib/types";
import { ReaderMode } from "./ReaderMode";

const fact = { text: "The model identified a resistor.", components: ["C1"], nets: [] };
const circuit: Circuit = {
  id: "test", image: "test.png", image_width: 100, image_height: 100,
  components: [{ id: "C1", category: "resistor", bbox: null, flags: {
    component_id: "C1", level: "no concern", strong_flags: [], weak_flags: [], verifier_p_wrong: null, reasons: [],
  } }],
  nets: [], flags: { circuit: { no_ground: true, no_supply: true, rail_conflict: false }, flagged_count: 0 }, flagged_count: 0,
  explanation: { layer1_overview: [fact], layer2_blocks: [fact], layer3_details: [fact] },
  student_explanation: {
    version: 1, language: "en", source: "templates", model: null, status: "offline", text: "Big picture\n" + fact.text, text_sha256: "test",
    sections: [{ id: "overview", title: "Big picture", sentences: [fact] }],
  },
};

describe("grounded circuit narration", () => {
  let utterances: SpeechSynthesisUtterance[];
  beforeEach(() => {
    vi.useFakeTimers();
    utterances = [];
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      constructor(text: string) { this.text = text; }
    });
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [], cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), paused: true,
      speak: (utterance: SpeechSynthesisUtterance) => utterances.push(utterance),
    });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  function finish() { act(() => utterances.at(-1)!.onend?.({} as SpeechSynthesisEvent)); }

  it("speaks the same canonical section and fact shown in Now speaking", () => {
    render(<ReaderMode circuit={circuit} status="unreviewed" shortcutsDisabled flowLayout />);
    fireEvent.click(screen.getByRole("button", { name: "Start reading" }));
    expect(utterances[0].text).toBe("Big picture");
    finish();
    act(() => vi.advanceTimersByTime(2500));
    expect(utterances[1].text).toBe(fact.text);
    expect(within(screen.getByRole("region", { name: "Now speaking" })).getByRole("status")).toHaveTextContent(fact.text);
    finish();
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(2);
  });

  it("keeps the next canonical fact paused until Resume", () => {
    render(<ReaderMode circuit={circuit} status="unreviewed" shortcutsDisabled flowLayout />);
    fireEvent.click(screen.getByRole("button", { name: "Start reading" }));
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(utterances[1].text).toBe(fact.text);
  });
});
