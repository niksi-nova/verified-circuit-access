import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLesson } from "@/lib/lessons/data";
import { LessonReader } from "./LessonReader";

afterEach(cleanup);

describe("LessonReader", () => {
  const lesson = getLesson("easy-01-basic-closed-circuit")!;

  it("has real figure_issues in its fixture (sanity check for the test below)", () => {
    expect(lesson.figure_issues.length).toBeGreaterThan(0);
  });

  it("never renders figure_issues or figure_ref in the student UI", () => {
    const { container } = render(<LessonReader lesson={lesson} />);
    const text = container.textContent ?? "";
    for (const issue of lesson.figure_issues) {
      expect(text).not.toContain(issue);
    }
    expect(text).not.toContain(lesson.figure_ref);
    expect(text.toLowerCase()).not.toContain("figure_ref");
  });

  it("shows every part name exactly as authored in parts[]", () => {
    render(<LessonReader lesson={lesson} />);
    // "Main blocks" tab lists every part name verbatim.
    for (const part of lesson.parts) {
      expect(screen.getAllByText(new RegExp(part.name.en, "i")).length).toBeGreaterThan(0);
    }
  });

  it("never shows circuit-pipeline trust wording", () => {
    const { container } = render(<LessonReader lesson={lesson} />);
    const text = container.textContent ?? "";
    expect(text).not.toContain("Machine-read");
    expect(text).not.toContain("Teacher-confirmed");
  });

  it("does not reveal the check answer before it is requested", () => {
    render(<LessonReader lesson={lesson} />);
    expect(screen.queryByText(lesson.check.a.en)).not.toBeInTheDocument();
  });
});


describe("lesson narration", () => {
  const lesson = getLesson("easy-01-basic-closed-circuit")!;
  let utterances: SpeechSynthesisUtterance[];
  const pause = vi.fn();
  const resume = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    utterances = [];
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      constructor(text: string) { this.text = text; }
    });
    vi.stubGlobal("speechSynthesis", {
      speak: vi.fn((utterance: SpeechSynthesisUtterance) => utterances.push(utterance)),
      cancel: vi.fn(), pause, resume, paused: true, getVoices: vi.fn(() => []),
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function finish(utterance = utterances.at(-1)!) {
    act(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent));
  }

  function expectDisplayedSpeech() {
    expect(utterances.at(-1)!.text).toBe(
      within(screen.getByRole("region", { name: "Now speaking" })).getByRole("status").textContent,
    );
  }

  it("reads the displayed text and advances through every part within three seconds, stopping at the question", () => {
    render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    for (let i = 0; i < 8; i++) {
      expectDisplayedSpeech();
      finish();
      expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(2500));
    }
    expect(utterances.at(-1)!.text).toBe(lesson.check.q.en);
    finish();
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(9);
    expect(screen.queryByText(lesson.check.a.en)).not.toBeInTheDocument();
  });

  it("lets Pause cancel the gap and Resume start the next part", () => {
    render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(utterances).toHaveLength(2);
    expectDisplayedSpeech();
  });

  it("pauses and resumes an unfinished utterance, then repeats the visible text", () => {
    render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(pause).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(resume).toHaveBeenCalled();
    expect(utterances).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
    expect(utterances).toHaveLength(2);
    expectDisplayedSpeech();
  });

  it("ignores stale narration callbacks and displays the answer while reading it", () => {
    render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const stale = utterances[0];
    fireEvent.click(screen.getByRole("button", { name: "Show the question" }));
    finish(stale);
    act(() => vi.advanceTimersByTime(3000));
    expect(utterances).toHaveLength(2);
    expectDisplayedSpeech();
    fireEvent.click(screen.getByRole("button", { name: "Show and hear the answer" }));
    expect(utterances.at(-1)!.text).toBe(lesson.check.a.en);
    expectDisplayedSpeech();
  });

  it("keeps the selected speed when automatically advancing", () => {
    render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Faster" }));
    expect(utterances.at(-1)!.rate).toBe(1.25);
    finish();
    act(() => vi.advanceTimersByTime(2500));
    expect(utterances.at(-1)!.rate).toBe(1.25);
    expectDisplayedSpeech();
  });

  it("cancels pending advancement when leaving a lesson", () => {
    const { unmount } = render(<LessonReader lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    finish();
    unmount();
    act(() => vi.advanceTimersByTime(10000));
    expect(utterances).toHaveLength(1);
  });
});
