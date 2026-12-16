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
