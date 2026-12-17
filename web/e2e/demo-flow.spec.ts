import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

async function voices(page: Page, lang = "en") {
  await page.route("**/api/narration/voices", (route) => route.fulfill({ json: [] }));
  await page.addInitScript((locale) => {
    localStorage.setItem("braille-press:locale", locale);
    let deliver: ((text: string) => void) | null = null;
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        deliver = (text) => { this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text } }] }); this.onend?.(); };
      }
      abort() { deliver = null; }
    } });
    window.addEventListener("demo-command", (event) => deliver?.((event as CustomEvent<string>).detail));
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string; constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ name: "English", lang: "en-US", voiceURI: "en" }, { name: "Kannada", lang: "kn-IN", voiceURI: "kn" }],
      speak: (utterance: SpeechSynthesisUtterance) => {
        document.documentElement.dataset.demoSpeech = utterance.text;
        document.documentElement.dataset.demoLang = utterance.lang;
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
      }, cancel: () => {}, pause: () => {}, resume: () => {}, paused: true,
    } });
  }, lang);
}

test("home and library form one upload-and-read workflow", async ({ page }, testInfo) => {
  await page.goto("/");
  const destinations = page.getByRole("navigation", { name: "Primary destinations" });
  await expect(destinations.getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("href", "/settings");
  await destinations.getByRole("link", { name: /Browse the library/ }).click();
  for (const name of ["Easy", "Medium", "Hard", "Higher-level circuits"]) {
    await expect(page.getByRole("tab", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await page.getByRole("tab", { name: /^Higher-level circuits/ }).click();
  await page.getByRole("searchbox", { name: "Find in index" }).fill("015");
  await page.getByRole("link", { name: /015/ }).click();
  await expect(page).toHaveURL(/\/circuit\/015$/);
  await page.getByRole("link", { name: "Library", exact: true }).first().click();
  await expect(page.getByRole("tab", { name: /^Higher-level circuits/ })).toHaveAttribute("data-state", "active");
  await page.getByRole("tab", { name: /^Easy/ }).click();
  await page.getByRole("link", { name: /Basic closed electric circuit/ }).click();
  await expect(page.getByRole("link", { name: "Upload a circuit", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Upload a circuit", exact: true }).click();
  await expect(page.getByRole("button", { name: /Example/ })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/library?level=higher");
  const mobileSearch = page.getByRole("searchbox", { name: "Find in index" });
  const searchBox = (await mobileSearch.boundingBox())!;
  expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(390);
  await mobileSearch.fill("015");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("library-mobile.png") });
});

for (const lang of ["en", "kn"]) {
  test(`uploading a simple circuit retains narration, voice commands and braille (${lang})`, async ({ page }) => {
    await voices(page, lang);
    let analyses = 0;
    await page.route("**/api/analyze", (route) => { analyses++; return route.fulfill({ status: 500 }); });
    await page.goto("/try");
    await page.locator('input[type="file"]').setInputFiles(path.resolve("../data/demo/easy/easy-03-two-resistors-series.png"));
    await expect(page).toHaveURL(/\/lessons\/easy-03-two-resistors-series$/);
    expect(analyses).toBe(0);
    await expect(page.getByRole("combobox", { name: lang === "en" ? "Reading voice" : "ಓದುವ ಧ್ವನಿ" })).toBeEnabled();
    const ready = page.waitForEvent("download");
    await page.getByRole("button", { name: lang === "en" ? "Download braille (.brf)" : "ಬ್ರೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (.brf)", exact: true }).click();
    const download = await ready;
    expect(download.suggestedFilename()).toBe(`easy-03-two-resistors-series-${lang}.brf`);
    expect((await readFile((await download.path())!)).length).toBeGreaterThan(100);
    await page.getByRole("button", { name: lang === "en" ? "Start" : "ಪ್ರಾರಂಭಿಸಿ", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-demo-lang", lang === "en" ? "en-US" : "kn-IN");
    await page.evaluate((text) => window.dispatchEvent(new CustomEvent("demo-command", { detail: text })), lang === "en" ? "pause" : "ವಿರಾಮ ನೀಡಿ");
    await expect(page.getByRole("button", { name: lang === "en" ? "Resume" : "ಮುಂದುವರಿಸಿ", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: lang === "en" ? "Stop listening" : "ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ", exact: true })).toBeVisible();
  });
}
