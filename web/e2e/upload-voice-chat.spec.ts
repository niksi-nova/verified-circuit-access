import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import type { Circuit } from "../lib/types";

const run = "b".repeat(64);

for (const lang of ["en", "kn"] as const) {
  test(`uploaded circuit voice commands and spoken tutor work together (${lang})`, async ({ page }) => {
    const circuits: Circuit[] = JSON.parse(await readFile(path.resolve("../demo/data/circuits.json"), "utf8"));
    const circuit = { ...circuits.find((c) => c.id === "015")!, image_url: `/api/runs/${run}/image` };
    await page.addInitScript((locale) => {
      localStorage.setItem("braille-press:locale", locale);
      let current: { onresult: ((event: unknown) => void) | null; onend: (() => void) | null } | null = null;
      Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
        onresult: ((event: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        start() {
          current = { onresult: (event) => this.onresult?.(event), onend: () => this.onend?.() };
          document.documentElement.dataset.uploadMic = "on";
          document.documentElement.dataset.uploadMicStarts = String(Number(document.documentElement.dataset.uploadMicStarts ?? 0) + 1);
        }
        abort() { document.documentElement.dataset.uploadMic = "off"; }
      } });
      window.addEventListener("upload-command", (event) => {
        current?.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: (event as CustomEvent<string>).detail } }] });
        current?.onend?.();
      });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
        text: string; constructor(text: string) { this.text = text; }
      } });
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
        getVoices: () => [{ name: "Rishi", lang: "en-IN", voiceURI: "rishi" }, { name: "Kannada", lang: "kn-IN", voiceURI: "kannada" }],
        speak: (utterance: SpeechSynthesisUtterance) => {
          document.documentElement.dataset.uploadSpeech = utterance.text;
          document.documentElement.dataset.uploadRate = String(utterance.rate);
          utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
        }, cancel: () => {}, pause: () => {}, resume: () => {}, paused: true,
      } });
    }, lang);
    await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ready" } }));
    await page.route("**/api/narration/voices", (route) => route.fulfill({ json: [] }));
    await page.route("**/api/runs", (route) => route.fulfill({ json: [] }));
    await page.route(`**/api/runs/${run}`, (route) => route.fulfill({ json: { result: circuit, from_saved: true } }));
    await page.route("**/api/localization/kannada", (route) => route.fulfill({ json: { translations: {} } }));
    await page.route("**/api/localization/kannada/braille", (route) => route.fulfill({ json: { brf: "TEST", pages: [], table: "test" } }));
    const answer = lang === "en" ? "The connections are machine-read and need teacher review." : "ಸಂಪರ್ಕಗಳನ್ನು ಶಿಕ್ಷಕರು ಪರಿಶೀಲಿಸಬೇಕು.";
    await page.route(`**/api/runs/${run}/chat`, async (route) => {
      const request = route.request().postDataJSON();
      expect(request.lang).toBe(lang);
      expect(request.question).toBe(lang === "en" ? "What does this circuit do?" : "ಈ ಸರ್ಕ್ಯೂಟ್ ಏನು ಮಾಡುತ್ತದೆ?");
      expect(request.current_text).toBeTruthy();
      await route.fulfill({ json: { answer, part_ids: [], run_id: run } });
    });
    await page.goto(`/try?run=${run}`);
    await page.getByText(lang === "en" ? "Reading options" : "ಓದುವ ಆಯ್ಕೆಗಳು", { exact: true }).click();
    await expect(page.getByRole("combobox", { name: lang === "en" ? "Reading voice" : "ಓದುವ ಧ್ವನಿ" })).toBeEnabled();
    await page.getByRole("button", { name: lang === "en" ? "Start reading" : "ಓದಲು ಪ್ರಾರಂಭಿಸಿ", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-upload-mic", "on");
    const say = async (text: string, restart = true) => {
      const starts = Number(await page.locator("html").getAttribute("data-upload-mic-starts"));
      await page.evaluate((detail) => window.dispatchEvent(new CustomEvent("upload-command", { detail })), text);
      if (restart) await expect.poll(async () => Number(await page.locator("html").getAttribute("data-upload-mic-starts"))).toBeGreaterThan(starts);
    };
    await say(lang === "en" ? "pause" : "ವಿರಾಮ ನೀಡಿ");
    await expect(page.getByRole("button", { name: lang === "en" ? "Resume" : "ಮುಂದುವರಿಸಿ", exact: true })).toBeVisible();
    await say(lang === "en" ? "continue" : "ಮುಂದುವರಿಸಿ");
    await expect(page.getByRole("button", { name: lang === "en" ? "Pause" : "ವಿರಾಮ", exact: true })).toBeVisible();
    await say(lang === "en" ? "faster" : "ವೇಗ ಹೆಚ್ಚಿಸಿ");
    await expect(page.locator("html")).toHaveAttribute("data-upload-rate", "1.25");
    await page.getByRole("button", { name: lang === "en" ? "Ask about this circuit" : "ಈ ಸರ್ಕ್ಯೂಟ್ ಬಗ್ಗೆ ಕೇಳಿ", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: lang === "en" ? "Circuit tutor" : "ಸರ್ಕ್ಯೂಟ್ ಶಿಕ್ಷಕ" });
    await expect(dialog).toBeVisible();
    await say(lang === "en" ? "What does this circuit do?" : "ಈ ಸರ್ಕ್ಯೂಟ್ ಏನು ಮಾಡುತ್ತದೆ?", false);
    await expect(dialog.getByRole("log")).toContainText(answer);
    await expect(page.locator("html")).toHaveAttribute("data-upload-speech", answer);
    await expect(page.locator("html")).toHaveAttribute("data-upload-mic", "off");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: lang === "en" ? "Resume" : "ಮುಂದುವರಿಸಿ", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-upload-mic", "on");
    await page.getByRole("button", { name: lang === "en" ? "Stop listening" : "ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-upload-mic", "off");
  });
}
