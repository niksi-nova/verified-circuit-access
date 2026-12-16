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
