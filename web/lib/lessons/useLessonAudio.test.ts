import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLessonAudio } from "./useLessonAudio";

describe("useLessonAudio", () => {
  let utterances: SpeechSynthesisUtterance[];
  let synthesis: { speak: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; resume: ReturnType<typeof vi.fn>; getVoices: ReturnType<typeof vi.fn>; paused: boolean };
  const request = { text: "The cell pushes current through the bulb.", lang: "en" as const };

  beforeEach(() => {
    utterances = [];
    window.localStorage.removeItem("braille-press:narration-voice:en");
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      constructor(text: string) { this.text = text; }
    });
    synthesis = {
      speak: vi.fn((utterance: SpeechSynthesisUtterance) => utterances.push(utterance)),
      cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), paused: false,
      getVoices: vi.fn(() => [{ lang: "en-US", name: "Installed English" }]),
    };
    vi.stubGlobal("speechSynthesis", synthesis);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.removeItem("braille-press:narration-voice:en");
    vi.unstubAllGlobals();
  });

  it("narrates the exact text with an installed voice and never creates a media element", () => {
    const media = vi.fn();
    vi.stubGlobal("Audio", media);
    const { result } = renderHook(() => useLessonAudio());
    act(() => result.current.play(request));
    expect(utterances[0].text).toBe(request.text);
    expect(utterances[0].lang).toBe("en-US");
    expect(utterances[0].voice).toMatchObject({ lang: "en-US", name: "Installed English" });
    expect(media).not.toHaveBeenCalled();
    expect(result.current.playing).toBe(true);
  });

  it("reports speech engine errors and lets Resume retry", () => {
    const { result } = renderHook(() => useLessonAudio());
    const onEnd = vi.fn();
    act(() => result.current.play(request, onEnd));
    act(() => utterances[0].onerror?.({ error: "not-allowed" } as SpeechSynthesisErrorEvent));
    expect(result.current.playing).toBe(false);
    expect(result.current.voiceUnavailable).toBe(true);
    expect(onEnd).not.toHaveBeenCalled();
    act(() => result.current.resume());
    expect(utterances).toHaveLength(2);
    expect(result.current.voiceUnavailable).toBe(false);
  });

  it("catches synchronous speech failures", () => {
    synthesis.speak.mockImplementation(() => { throw new Error("Speech engine unavailable"); });
    const { result } = renderHook(() => useLessonAudio());
    expect(() => act(() => result.current.play(request))).not.toThrow();
    expect(result.current.playing).toBe(false);
    expect(result.current.voiceUnavailable).toBe(true);
  });

  it("resumes a genuinely paused utterance", () => {
    const { result } = renderHook(() => useLessonAudio());
    act(() => result.current.play(request));
    act(() => result.current.pause());
    synthesis.paused = true;
    act(() => result.current.resume());
    expect(synthesis.pause).toHaveBeenCalled();
    expect(synthesis.resume).toHaveBeenCalled();
    expect(utterances).toHaveLength(1);
    expect(result.current.playing).toBe(true);
  });

  it("restarts the displayed text if the browser discarded paused speech", () => {
    const { result } = renderHook(() => useLessonAudio());
    act(() => result.current.play(request));
    act(() => result.current.pause());
    synthesis.paused = false;
    act(() => result.current.resume());
    expect(utterances).toHaveLength(2);
    expect(utterances[1].text).toBe(request.text);
  });

  it("does not announce successful playback with no matching voice or missing speech support", () => {
    synthesis.getVoices.mockReturnValue([{ lang: "fr-FR" }]);
    const { result } = renderHook(() => useLessonAudio());
    act(() => result.current.play(request));
    expect(synthesis.speak).not.toHaveBeenCalled();
    expect(result.current.playing).toBe(false);
    expect(result.current.voiceUnavailable).toBe(true);
    vi.stubGlobal("speechSynthesis", undefined);
    act(() => result.current.play(request));
    expect(result.current.playing).toBe(false);
    expect(result.current.voiceUnavailable).toBe(true);
  });

  it("ignores delayed events from replaced utterances", () => {
    const { result } = renderHook(() => useLessonAudio());
    const onEnd = vi.fn();
    act(() => result.current.play(request, onEnd));
    const staleEnd = utterances[0].onend;
    const staleError = utterances[0].onerror;
    act(() => result.current.play({ ...request, text: "The next part." }, onEnd));
    act(() => {
      staleEnd?.call(utterances[0], {} as SpeechSynthesisEvent);
      staleError?.call(utterances[0], {} as SpeechSynthesisErrorEvent);
    });
    expect(onEnd).not.toHaveBeenCalled();
    expect(result.current.playing).toBe(true);
    expect(result.current.voiceUnavailable).toBe(false);
  });
  it("remembers an explicit voice and uses it for the next sentence", () => {
    synthesis.getVoices.mockReturnValue([
      { lang: "en-IN", name: "Rishi", voiceURI: "rishi" },
      { lang: "en-US", name: "Samantha", voiceURI: "samantha" },
    ]);
    const { result } = renderHook(() => useLessonAudio());
    act(() => result.current.play(request));
    expect(utterances[0].voice?.name).toBe("Samantha");
    expect(utterances[0].pitch).toBe(1);
    act(() => result.current.changeVoice("rishi"));
    expect(utterances.at(-1)!.voice?.name).toBe("Rishi");
    act(() => result.current.play({ ...request, text: "Next sentence." }));
    expect(utterances.at(-1)!.voice?.name).toBe("Rishi");
    expect(window.localStorage.getItem("braille-press:narration-voice:en")).toBe("rishi");
  });

  it("updates the chooser when the browser finishes loading voices", () => {
    const listeners = new EventTarget();
    Object.assign(synthesis, {
      addEventListener: listeners.addEventListener.bind(listeners),
      removeEventListener: listeners.removeEventListener.bind(listeners),
    });
    synthesis.getVoices.mockReturnValue([]);
    const { result } = renderHook(() => useLessonAudio());
    expect(result.current.availableVoices).toHaveLength(0);
    synthesis.getVoices.mockReturnValue([{ lang: "en-US", name: "Samantha", voiceURI: "samantha" }]);
    act(() => listeners.dispatchEvent(new Event("voiceschanged")));
    expect(result.current.selectedVoiceId).toBe("samantha");
    expect(result.current.availableVoices).toHaveLength(1);
  });

  it("plays the selected system voice as audio and honours Pause while audio is loading", async () => {
    const nativeVoices = [
      { name: "Samantha", lang: "en-US", voiceURI: "native:Samantha" },
      { name: "Rishi", lang: "en-IN", voiceURI: "native:Rishi" },
    ];
    let finishLoading!: (value: object) => void;
    const loading = new Promise<object>((resolve) => { finishLoading = resolve; });
    const audioInstances: { play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; playbackRate: number }[] = [];
    vi.stubGlobal("URL", Object.assign(class extends URL {}, {
      createObjectURL: vi.fn(() => "blob:narration-test"), revokeObjectURL: vi.fn(),
    }));
    vi.stubGlobal("Audio", class {
      playbackRate = 1;
      play = vi.fn(() => Promise.resolve());
      pause = vi.fn();
      constructor() { audioInstances.push(this); }
    });
    const response = { ok: true, headers: new Headers({ "Content-Type": "audio/wav" }), blob: async () => new Blob(["x".repeat(100)]) };
    const fetcher = vi.fn((url: string, options?: RequestInit) => {
      if (url.endsWith("/voices")) return Promise.resolve({ ok: true, json: async () => nativeVoices });
      const voice = JSON.parse(options!.body as string).voice;
      return voice === "Samantha" ? loading : Promise.resolve(response);
    });
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useLessonAudio("en", true));
    await waitFor(() => expect(result.current.selectedVoiceId).toBe("native:Samantha"));
    act(() => result.current.play({ ...request, text: "A system narration sentence." }));
    act(() => result.current.pause());
    await act(async () => { finishLoading(response); await loading; });
    expect(audioInstances).toHaveLength(0);
    act(() => result.current.resume());
    await waitFor(() => expect(audioInstances).toHaveLength(1));
    expect(audioInstances[0].play).toHaveBeenCalled();
    act(() => result.current.changeRate(0.25));
    expect(audioInstances[0].playbackRate).toBe(1.25);
    act(() => result.current.changeVoice("native:Rishi"));
    await waitFor(() => expect(audioInstances).toHaveLength(2));
    expect(fetcher.mock.calls.some(([, options]) => options && JSON.parse(options.body as string).voice === "Rishi")).toBe(true);
    expect(synthesis.speak).not.toHaveBeenCalled();
  });

});
