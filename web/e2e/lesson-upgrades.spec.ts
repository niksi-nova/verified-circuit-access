import { test, expect, type Page } from "@playwright/test";

async function mockLessonVoices(page: Page) {
  await page.route("**/api/narration/voices", (route) => route.fulfill({ json: [] }));
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string; constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ name: "Samantha", lang: "en-US", voiceURI: "samantha" }, { name: "Rishi", lang: "en-IN", voiceURI: "rishi" }],
      speak: (utterance: SpeechSynthesisUtterance) => {
        document.documentElement.dataset.lessonVoice = utterance.voice?.name;
        document.documentElement.dataset.lessonRate = String(utterance.rate);
        document.documentElement.dataset.lessonSpeech = utterance.text;
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
      }, cancel: () => {}, pause: () => {}, resume: () => {},
    } });
  });
}

test("lessons preview and retain the selected reading voice", async ({ page }) => {
  await mockLessonVoices(page);
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  const chooser = page.getByRole("combobox", { name: "Reading voice" });
  await chooser.selectOption("rishi");
  await page.getByRole("button", { name: "Test voice", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lesson-voice", "Rishi");
  await expect(page.getByRole("region", { name: "Now speaking" }).getByRole("status")).toHaveText(await page.locator("html").getAttribute("data-lesson-speech") ?? "");
  await page.reload();
  await expect(chooser).toHaveValue("rishi");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lesson-voice", "Rishi");
});


test("lesson speed selection and faster/slower buttons control narration", async ({ page }) => {
  await mockLessonVoices(page);
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  const speed = page.getByRole("combobox", { name: "Speed", exact: true });
  await speed.selectOption("1.5");
  await expect(speed).toHaveValue("1.5");
  await page.getByRole("button", { name: "Test voice", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lesson-rate", "1.5");
  await page.getByRole("button", { name: "Slower", exact: true }).click();
  await expect(speed).toHaveValue("1.25");
  await expect(page.locator("html")).toHaveAttribute("data-lesson-rate", "1.25");
  await speed.selectOption("2");
  await page.getByRole("button", { name: "Faster", exact: true }).click();
  await expect(speed).toHaveValue("2");
  await speed.selectOption("0.5");
  await page.getByRole("button", { name: "Slower", exact: true }).click();
  await expect(speed).toHaveValue("0.5");
});

test("prepared lessons download braille in English and Kannada", async ({ page }) => {
  for (const locale of ["en", "kn"]) {
    await page.addInitScript((lang) => localStorage.setItem("braille-press:locale", lang), locale);
    await page.goto("/lessons/easy-01-basic-closed-circuit");
    const button = page.getByRole("button", { name: locale === "en" ? "Download braille (.brf)" : "ಬ್ರೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (.brf)", exact: true });
    const downloadReady = page.waitForEvent("download");
    await button.click();
    const download = await downloadReady;
    expect(download.suggestedFilename()).toBe(`easy-01-basic-closed-circuit-${locale}.brf`);
    const file = await import("node:fs/promises");
    const bytes = await file.readFile((await download.path())!);
    expect(bytes.length).toBeGreaterThan(100);
    expect([...bytes].every((value) => value >= 32 && value <= 95 || [10, 12, 13].includes(value))).toBe(true);
  }
});

test("lessons download a tactile diagram bundle for the selected paper size", async ({ page }) => {
  await mockLessonVoices(page);
  await page.goto("/lessons/easy-03-two-resistors-series");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  await page.getByRole("combobox", { name: "Page size", exact: true }).selectOption("Letter");
  const ready = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download tactile diagram (.zip)", exact: true }).click();
  const download = await ready;
  expect(download.suggestedFilename()).toBe("easy-03-two-resistors-series-en-Letter-tactile.zip");
  const fs = await import("node:fs/promises");
  const bytes = await fs.readFile((await download.path())!);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
});

test("English and Kannada voice commands control lessons and stop listening explicitly", async ({ page }) => {
  await mockLessonVoices(page);
  await page.addInitScript(() => {
    type Result = { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] };
    let current: { onresult: ((event: Result) => void) | null; onend: (() => void) | null } | null = null;
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
      onresult: ((event: Result) => void) | null = null;
      onend: (() => void) | null = null;
      start() { current = { onresult: (event) => this.onresult?.(event), onend: () => this.onend?.() }; document.documentElement.dataset.lessonMic = "listening"; document.documentElement.dataset.micStarts = String(Number(document.documentElement.dataset.micStarts ?? 0) + 1); }
      abort() { document.documentElement.dataset.lessonMic = "off"; }
    } });
    window.addEventListener("lesson-command", (event) => {
      current?.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: (event as CustomEvent<string>).detail } }] });
      current?.onend?.();
    });
  });
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lesson-mic", "listening");
  const say = async (text: string) => {
    const starts = Number(await page.locator("html").getAttribute("data-mic-starts"));
    await page.evaluate((detail) => window.dispatchEvent(new CustomEvent("lesson-command", { detail })), text);
    await expect.poll(async () => Number(await page.locator("html").getAttribute("data-mic-starts"))).toBeGreaterThan(starts);
  };
  await say("pause");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await say("ಮುಂದುವರಿಸಿ");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await say("ನಿಧಾನವಾಗಿ");
  await expect(page.getByRole("combobox", { name: "Speed", exact: true })).toHaveValue("0.75");
  await say("faster");
  await expect(page.getByRole("combobox", { name: "Speed", exact: true })).toHaveValue("1");
  await say("What happens if I pause here?");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Stop listening", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lesson-mic", "off");
});

test("main lesson Play accepts interim pause and continue commands across recognition restarts", async ({ page }) => {
  await mockLessonVoices(page);
  await page.addInitScript(() => {
    type Result = { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] };
    let current: { onresult: ((event: Result) => void) | null; onend: (() => void) | null };
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
      onresult: ((event: Result) => void) | null = null;
      onend: (() => void) | null = null;
      continuous = true;
      interimResults = false;
      start() {
        current = { onresult: (event) => this.onresult?.(event), onend: () => this.onend?.() };
        document.documentElement.dataset.shortSessions = String(!this.continuous && this.interimResults);
        document.documentElement.dataset.commandStarts = String(Number(document.documentElement.dataset.commandStarts ?? 0) + 1);
      }
      abort() {}
    } });
    window.addEventListener("main-command", (event) => {
      const { text, final, end } = (event as CustomEvent<{ text: string; final: boolean; end: boolean }>).detail;
      current.onresult?.({ resultIndex: 0, results: [{ isFinal: final, 0: { transcript: text } }] });
      if (end) current.onend?.();
    });
  });
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  await page.getByRole("group", { name: "Audio controls" }).getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-short-sessions", "true");
  const say = (text: string, final = false, end = false) => page.evaluate((detail) => window.dispatchEvent(new CustomEvent("main-command", { detail })), { text, final, end });
  await say("pause");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await say("pause", true, true);
  await expect(page.locator("html")).toHaveAttribute("data-command-starts", "2");
  await say("ಮುಂದುವರಿಸಿ", false);
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await say("ಮುಂದುವರಿಸಿ", true, true);
  await expect(page.locator("html")).toHaveAttribute("data-command-starts", "3");
  await say("faster");
  await say("faster", true, true);
  await expect(page.getByRole("combobox", { name: "Speed", exact: true })).toHaveValue("1.25");
  await page.getByRole("button", { name: "Stop listening", exact: true }).click();
});

test("the lesson chatbot accepts a spoken question, uses current context and reads its answer", async ({ page }) => {
  await mockLessonVoices(page);
  await page.addInitScript(() => {
    type Result = { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] };
    let deliver: ((event: Result) => void) | null = null;
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
      onresult: ((event: Result) => void) | null = null;
      onend: (() => void) | null = null;
      start() { deliver = (event) => this.onresult?.(event); document.documentElement.dataset.chatMic = "listening"; }
      abort() { document.documentElement.dataset.chatMic = "off"; }
    } });
    window.addEventListener("ask-lesson", (event) => deliver?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: (event as CustomEvent<string>).detail } }] }));
  });
  const answer = "R1 and R2 lie on one path. Their resistances add to 12 ohms.";
  await page.route("**/api/lessons/easy-03-two-resistors-series/chat", async (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.lang).toBe("en");
    expect(payload.current_text.length).toBeGreaterThan(20);
    expect(payload.question).toBe("Why are these resistors in series?");
    await route.fulfill({ json: { answer, lesson_id: "easy-03-two-resistors-series", part_ids: ["r1", "r2"] } });
  });
  await page.goto("/lessons/easy-03-two-resistors-series");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  await page.getByRole("button", { name: "Ask about this lesson", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Lesson tutor" });
  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-chat-mic", "listening");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("ask-lesson", { detail: "Why are these resistors in series?" })));
  await expect(dialog.getByRole("log")).toContainText(answer);
  await expect(page.locator("html")).toHaveAttribute("data-lesson-speech", answer);
  await expect(page.locator("html")).toHaveAttribute("data-chat-mic", "off");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

for (const speechMode of ["missing", "unsupported"] as const) {
test(`lesson voice input falls back to Sarvam clips and releases the microphone (${speechMode})`, async ({ page }) => {
  await mockLessonVoices(page);
  await page.addInitScript((mode) => {
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: mode === "missing" ? undefined : class {
      onerror: ((event: { error: string }) => void) | null = null;
      start() { queueMicrotask(() => this.onerror?.({ error: "language-not-supported" })); }
      abort() {}
    } });
    Object.defineProperty(window, "webkitSpeechRecognition", { configurable: true, value: undefined });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      const context = new AudioContext();
      await context.resume();
      const oscillator = context.createOscillator();
      const destination = context.createMediaStreamDestination();
      oscillator.connect(destination);
      oscillator.start();
      setTimeout(() => oscillator.stop(), 1000);
      Object.defineProperty(window, "lessonTestTrack", { configurable: true, value: destination.stream.getAudioTracks()[0] });
      return destination.stream;
    } });
  }, speechMode);
  await page.route("**/api/lessons/speech/transcribe", async (route) => {
    const body = route.request().postDataBuffer()!;
    // Opus size varies with browser scheduling and compression. Verify the
    // actual WebM container rather than an arbitrary multipart byte count.
    expect(body.indexOf(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))).toBeGreaterThan(0);
    expect(body.toString()).toContain("audio/webm");
    await route.fulfill({ json: { transcript: "pause" } });
  });
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop listening", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Stop listening", exact: true }).click();
  expect(await page.evaluate(() => (Reflect.get(window, "lessonTestTrack") as MediaStreamTrack).readyState)).toBe("ended");
});
}

test("lesson upgrades and the tutor fit a small screen", async ({ page }, testInfo) => {
  await mockLessonVoices(page);
  await page.addInitScript(() => Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
    start() {} abort() {}
  } }));
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Ask about this lesson", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Lesson tutor" });
  await expect(dialog.getByRole("textbox", { name: "Your question" })).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  await page.screenshot({ path: testInfo.outputPath("lesson-tutor-mobile.png") });
});
