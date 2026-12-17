import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Circuit } from "../lib/types";

test("language selection translates pages and survives navigation and reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ಕನ್ನಡ", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
  await expect(page.getByRole("heading", { name: "ಪರಿಪಥ ಚಿತ್ರವನ್ನು ಓದಿ" })).toBeVisible();
  await page.getByRole("link").filter({ has: page.getByRole("heading", { name: "ಗ್ರಂಥಾಲಯ ನೋಡಿ" }) }).click();
  await expect(page.getByRole("heading", { name: "ಗ್ರಂಥಾಲಯ", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /ಉನ್ನತ ಮಟ್ಟದ ಸರ್ಕ್ಯೂಟ್‌ಗಳು/ }).click();
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "ಪಟ್ಟಿಯಲ್ಲಿ ಹುಡುಕಿ" })).toBeVisible();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
});

test("major pages have accessible Kannada controls and the home has a true background", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("braille-press:locale", "kn"));
  for (const [route, heading] of [["/", "ಪರಿಪಥ ಚಿತ್ರವನ್ನು ಓದಿ"], ["/try", "ಪರಿಪಥ ಸೇರಿಸಿ"], ["/settings", "ಸೆಟ್ಟಿಂಗ್‌ಗಳು"], ["/lessons", "ಪಾಠಗಳು"], ["/about", "ಪರಿಚಯ"], ["/status", "ಸ್ಥಿತಿ"]]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations, route).toEqual([]);
    if (route === "/") {
      expect(await page.locator("header").evaluate((header) => {
        let el: Element | null = header;
        while (el && !getComputedStyle(el).backgroundImage.includes("home-circuit-traces.svg")) el = el.parentElement;
        return !!el;
      })).toBe(true);
      expect((await page.locator("header").boundingBox())!.y).toBeLessThan(40);
      await expect(page.locator("svg[class*='circuitBackground']")).toHaveCount(0);
    }
  }
});

test("Kannada circuit text, narration, text downloads and braille use the same language", async ({ page }, testInfo) => {
  const circuits: Circuit[] = JSON.parse(await readFile(path.resolve("../demo/data/circuits.json"), "utf8"));
  const circuit = circuits.find((entry) => entry.id === "015")!;
  await page.addInitScript(() => {
    localStorage.setItem("braille-press:locale", "kn");
    let current: SpeechSynthesisUtterance | null = null;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string; constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [{ name: "Kannada test voice", lang: "kn-IN", voiceURI: "test-kn" }],
      speak: (utterance: SpeechSynthesisUtterance) => {
        current = utterance;
        document.documentElement.dataset.spoken = utterance.text;
        document.documentElement.dataset.spokenLang = utterance.lang;
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
      }, cancel: () => {}, pause: () => {}, resume: () => {},
    } });
    window.addEventListener("finish-kn-speech", () => current?.onend?.(new Event("end") as SpeechSynthesisEvent));
  });
  await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ready" } }));
  await page.route("**/api/runs", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/runs/kannada", (route) => route.fulfill({ json: { result: circuit, from_saved: true, saved_timestamp: "2026-12-15T00:00:00Z" } }));
  const brailleReady = page.waitForResponse((response) => response.url().endsWith("/api/localization/kannada/braille") && response.status() === 200);
  await page.goto("/try?run=kannada");
  await expect(page.getByRole("heading", { name: "3. ಫಲಿತಾಂಶ" })).toBeVisible();
  const brailleResponse = await brailleReady;
  expect((await brailleResponse.json()).table).toBe("kn.tbl");
  await expect(page.getByRole("link", { name: "ಬ್ರೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (.brf)", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "ಓದಲು ಪ್ರಾರಂಭಿಸಿ", exact: true }).click();
  const speaking = page.getByRole("region", { name: "ಈಗ ಓದುತ್ತಿರುವುದು" }).getByRole("status");
  await expect(speaking).toHaveText("ಒಟ್ಟಾರೆ ನೋಟ");
  await expect(page.locator("html")).toHaveAttribute("data-spoken-lang", "kn-IN");
  await page.evaluate(() => window.dispatchEvent(new Event("finish-kn-speech")));
  await expect(speaking).toContainText("ಮಾದರಿಯು", { timeout: 6000 });
  await expect(page.locator("html")).toHaveAttribute("data-spoken", await speaking.innerText());
  await page.getByRole("button", { name: "ವಿರಾಮ", exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath("kannada-reader.png") });
  await page.getByRole("radio", { name: "ಡೌನ್‌ಲೋಡ್‌ಗಳು", exact: true }).click();
  const all = page.getByRole("link", { name: "ಎಲ್ಲ ಹಂತಗಳು", exact: true });
  const downloaded = decodeURIComponent((await all.getAttribute("href"))!.split(",").slice(1).join(","));
  expect(downloaded).toContain("ಒಟ್ಟಾರೆ ನೋಟ");
  expect(downloaded).toContain("C6");
  expect(downloaded).not.toContain("The model identified");
});
