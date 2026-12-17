import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseLessonCommand } from "./voiceCommands";
import { useSpeechInput } from "./useSpeechInput";

class Recognition {
  static current: Recognition;
  continuous = true;
  interimResults = false;
  lang = "";
  onresult: ((event: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => { Recognition.current = this; });
  abort = vi.fn();
  say(text: string, isFinal = false) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript: text } }] });
  }
}

describe("lesson microphone sessions", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal("SpeechRecognition", Recognition); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("delivers a short command before finalization and never repeats its final result", async () => {
    const receive = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en", receive, true, (text) => parseLessonCommand(text) !== null));
    await act(() => result.current.start());
    expect(Recognition.current.continuous).toBe(false);
    expect(Recognition.current.interimResults).toBe(true);
    act(() => Recognition.current.say("faster"));
    act(() => Recognition.current.say("faster", true));
    expect(receive).toHaveBeenCalledExactlyOnceWith("faster");
  });

  it("ignores arbitrary interim narration and restarts for the next Kannada command", async () => {
    const receive = vi.fn();
    const { result } = renderHook(() => useSpeechInput("kn", receive, true, (text) => parseLessonCommand(text) !== null));
    await act(() => result.current.start());
    act(() => Recognition.current.say("What happens if I pause here?"));
    expect(receive).not.toHaveBeenCalled();
    act(() => Recognition.current.say("ವಿರಾಮ ನೀಡಿ"));
    expect(receive).toHaveBeenLastCalledWith("ವಿರಾಮ ನೀಡಿ");
    act(() => { Recognition.current.onend?.(); vi.advanceTimersByTime(250); });
    expect(Recognition.current.start).toHaveBeenCalledTimes(2);
    act(() => Recognition.current.say("ಮುಂದುವರಿಸಿ"));
    expect(receive).toHaveBeenLastCalledWith("ಮುಂದುವರಿಸಿ");
  });

  it("keeps chatbot questions final-only and closes the microphone after the answer", async () => {
    const receive = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en", receive, false));
    await act(() => result.current.start());
    expect(Recognition.current.interimResults).toBe(false);
    act(() => Recognition.current.say("Why is this"));
    expect(receive).not.toHaveBeenCalled();
    act(() => Recognition.current.say("Why is this circuit closed?", true));
    expect(receive).toHaveBeenCalledExactlyOnceWith("Why is this circuit closed?");
    expect(result.current.listening).toBe(false);
    expect(Recognition.current.abort).toHaveBeenCalledOnce();
  });

  it("cancels pending restarts when listening is stopped", async () => {
    const receive = vi.fn();
    const { result } = renderHook(() => useSpeechInput("en", receive));
    await act(() => result.current.start());
    act(() => Recognition.current.onend?.());
    act(() => result.current.stop());
    act(() => vi.advanceTimersByTime(1000));
    expect(Recognition.current.start).toHaveBeenCalledOnce();
    expect(result.current.listening).toBe(false);
  });
});
