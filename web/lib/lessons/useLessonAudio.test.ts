import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useLessonAudio } from "./useLessonAudio";

// jsdom's HTMLMediaElement.play() always rejects ("not implemented"),
// which is exactly the shape of a real 404/unsupported-source failure —
// perfect for exercising the audio-file-fails-fall-back-to-speech path
// without a real network request.

describe("useLessonAudio", () => {
  it("falls back cleanly when the manifest file fails, and pause/resume afterwards never touch the broken <audio> element", async () => {
    const { result } = renderHook(() => useLessonAudio());

    act(() => {
      result.current.play({ url: "/audio/does-not-exist/step.en.mp3", text: "hello", lang: "en" });
    });

    // The failed play() promise settles asynchronously — wait for the
    // fallback path to finish instead of asserting mid-flight.
    await waitFor(() => expect(result.current.playing).toBe(false));

    // Regression test for a real crash: pause() and resume() used to
    // call audioRef.current.pause()/.play() on the now-unusable element
    // left behind by the failed load, throwing
    // "NotSupportedError: The media resource ... was not suitable."
    expect(() => act(() => result.current.pause())).not.toThrow();
    expect(() => act(() => result.current.resume())).not.toThrow();
  });

  it("speech-only playback (no url) never touches an <audio> element at all", async () => {
    const { result } = renderHook(() => useLessonAudio());

    act(() => {
      result.current.play({ text: "R1, four ohms", lang: "en" });
    });

    expect(() => act(() => result.current.pause())).not.toThrow();
    expect(() => act(() => result.current.resume())).not.toThrow();
    expect(() => act(() => result.current.repeat())).not.toThrow();
  });
});
