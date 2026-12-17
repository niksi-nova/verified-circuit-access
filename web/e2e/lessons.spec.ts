import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const THEMES = ["braille-press", "night-press"] as const;
const LOCALES = ["en", "kn"] as const;
const LESSON_IDS = ["easy-03-two-resistors-series", "medium-03-series-parallel-a"];

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

for (const theme of THEMES) {
  for (const locale of LOCALES) {
    test.describe(`lessons — ${theme} theme, ${locale} locale`, () => {
      const label = (english: string) => locale === "en" ? english : ({
        "Lessons": "ಪಾಠಗಳು", "Show the question": "ಪ್ರಶ್ನೆ ತೋರಿಸಿ", "Show and hear the answer": "ಉತ್ತರ ನೋಡಿ ಮತ್ತು ಕೇಳಿ",
        "Main blocks": "ಮುಖ್ಯ ವಿಭಾಗಗಳು", "Every part": "ಪ್ರತಿಯೊಂದು ಭಾಗ", "Explanation layer": "ವಿವರಣೆಯ ಹಂತ",
      } as Record<string, string>)[english];
      test.beforeEach(async ({ page }) => {
        await page.addInitScript(
          ([t, l]) => {
            window.localStorage.setItem("braille-press:theme", t);
            window.localStorage.setItem("braille-press:locale", l);
          },
          [theme, locale] as const,
        );
      });

      test("/lessons has no WCAG violations and fits one viewport", async ({ page }) => {
        await page.goto("/lessons");
        await expect(page.getByRole("heading", { name: label("Lessons") })).toBeVisible();
        const [scrollHeight, viewportHeight] = await page.evaluate(() => [
          document.documentElement.scrollHeight,
          window.innerHeight,
        ]);
        expect(scrollHeight).toBeLessThanOrEqual(viewportHeight);
        await expectAccessible(page);
      });

      test("/lessons never shows banned words or circuit-pipeline wording", async ({ page }) => {
        await page.goto("/lessons");
        const text = (await page.locator("body").innerText()).toLowerCase();
        for (const word of ["hardcoded", "demo", "mock", "sample"]) {
          expect(text).not.toContain(word);
        }
        expect(text).not.toContain("machine-read");
      });

      for (const id of LESSON_IDS) {
        test(`/lessons/${id} has no WCAG violations`, async ({ page }) => {
          await page.goto(`/lessons/${id}`);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expectAccessible(page);
        });

        test(`/lessons/${id}: check yourself reveals the question then the answer on request`, async ({ page }) => {
          await page.goto(`/lessons/${id}`);
          await page.getByRole("button", { name: label("Show the question") }).click();
          await expect(page.getByRole("button", { name: label("Show and hear the answer") })).toBeVisible();
          await expectAccessible(page);
          await page.getByRole("button", { name: label("Show and hear the answer") }).click();
          await expect(page.getByRole("button", { name: label("Show and hear the answer") })).toHaveCount(0);
          await expectAccessible(page);
        });

        test(`/lessons/${id}: layer tabs switch between big picture, main blocks and every part`, async ({ page }) => {
          await page.goto(`/lessons/${id}`);
          await page.getByRole("tab", { name: label("Main blocks") }).click();
          await expect(page.getByRole("tab", { name: label("Main blocks") })).toHaveAttribute("data-state", "active");
          await page.getByRole("tab", { name: label("Every part") }).click();
          await expect(page.getByRole("tab", { name: label("Every part") })).toHaveAttribute("data-state", "active");
          // Measure the settled tab colors, rather than an intermediate animation frame.
          await page.getByRole("tablist", { name: label("Explanation layer") }).evaluate(async (tabs) => {
            await Promise.all(tabs.getAnimations({ subtree: true }).map((animation) => animation.finished));
          });
          await expectAccessible(page);
        });
      }
    });
  }
}

test("/lessons/review (teacher desk) is reachable and shows figure issues", async ({ page }) => {
  await page.goto("/lessons");
  await page.getByRole("link", { name: "Teacher desk" }).click();
  await expect(page).toHaveURL(/\/lessons\/review$/);
  await expect(page.getByRole("heading", { name: "Teacher desk" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
});

test("the student lesson screen never shows figure_issues text", async ({ page }) => {
  // easy-01 has real figure_issues authored for teacher review.
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  const text = await page.locator("body").innerText();
  expect(text).not.toContain("Current arrows and the ammeter's");
  expect(text).not.toContain("compilation item");
});


test("all 20 lessons display their extracted circuit diagrams", async ({ page }) => {
  const { getAllLessons } = await import("../lib/lessons/data");
  const lessons = getAllLessons();
  expect(lessons).toHaveLength(20);
  for (const lesson of lessons) {
    await page.goto(`/lessons/${lesson.id}`);
    const diagram = page.locator(`img[src="/figures/${lesson.id}.png"]`);
    await expect(diagram).toBeVisible();
    await expect(diagram).toHaveAttribute("src", `/figures/${lesson.id}.png`);
    await expect.poll(() => diagram.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(1000);
  }
});


test("lesson read aloud uses speech, advances, and pauses without loading media files", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(() => {
    // A missing/unsupported media source must never be used for lesson text.
    Object.defineProperty(window, "Audio", { configurable: true, value: class {
      constructor() { throw new DOMException("Unsupported media", "NotSupportedError"); }
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string;
      constructor(text: string) { this.text = text; }
    } });
    let current: SpeechSynthesisUtterance | null = null;
    let paused = false;
    const voice = { lang: "en-US", name: "English", default: true, localService: true, voiceURI: "test" };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [voice],
      speak: (utterance: SpeechSynthesisUtterance) => {
        current = utterance;
        document.documentElement.dataset.narration = utterance.text;
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
      },
      cancel: () => { current = null; },
      pause: () => { paused = true; },
      resume: () => { paused = false; },
      get paused() { return paused; },
    } });
    window.addEventListener("finish-lesson-speech", () => {
      current?.onend?.(new Event("end") as SpeechSynthesisEvent);
    });
  });
  await page.route("**/api/narration/voices", (route) => route.fulfill({ json: [] }));
  await page.goto("/lessons/easy-01-basic-closed-circuit");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const speaking = page.getByRole("region", { name: "Now speaking" }).getByRole("status");
  const firstText = await speaking.innerText();
  await expect(page.locator("html")).toHaveAttribute("data-narration", firstText);
  await page.evaluate(() => window.dispatchEvent(new Event("finish-lesson-speech")));
  await page.clock.runFor(2500);
  await expect(speaking).not.toHaveText(firstText);
  await expect(page.locator("html")).toHaveAttribute("data-narration", (await speaking.innerText()));
  const secondText = await speaking.innerText();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-lesson-speech")));
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.runFor(5000);
  await expect(speaking).toHaveText(secondText);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(speaking).not.toHaveText(secondText);
  expect(errors).toEqual([]);
});
