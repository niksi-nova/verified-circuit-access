import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import type { Circuit } from "../lib/types";

async function setupUpload(page: Page) {
  // Use a real saved circuit and scan; isolate layout checks from inference timing.
  const circuits: Circuit[] = JSON.parse(await readFile(path.resolve("../demo/data/circuits.json"), "utf8"));
  const circuit = circuits.find((entry) => entry.id === "015")!;
  const image = await readFile(path.resolve("../data/image2net/images/015.png"));
  await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ready" } }));
  await page.route("**/api/runs", (route) => route.fulfill({ json: Array.from({ length: 25 }, (_, i) => ({
    sha256: `layout-${i}`, timestamp: "2026-12-15T09:48:44Z", duration_seconds: 5,
  })) }));
  await page.route("**/api/runs/layout", (route) => route.fulfill({ json: {
    result: circuit, from_saved: true, saved_timestamp: "2026-12-15T09:48:44Z",
  } }));
  await page.route("**/api/runs/layout/image?*", (route) => route.fulfill({ body: image, contentType: "image/png" }));
  await page.route("**/api/examples/*", (route) => route.fulfill({ body: image, contentType: "image/png" }));
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  // Root overflow-x:hidden must not conceal an oversized control or panel.
  const escaped = await page.locator("button, [role='tablist'], [role='group'], [role='radiogroup'], section").evaluateAll((elements) =>
    elements.filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && (rect.left < -1 || rect.right > window.innerWidth + 1);
    }).map((el) => el.textContent?.slice(0, 80)),
  );
  expect(escaped).toEqual([]);
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 800, height: 600 }, { width: 390, height: 844 }, { width: 320, height: 640 }]) {
  test(`upload result scrolls without overlaps at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await setupUpload(page);
    await page.goto("/try?run=layout");
    await expect(page.getByRole("heading", { name: "3. Result" })).toBeVisible();
    const braille = page.getByRole("link", { name: "Download braille (.brf)", exact: true });
    await expect(braille).toBeVisible();
    const diagram = page.getByRole("group", { name: "Diagram", exact: true });
    const nowSpeaking = page.getByRole("region", { name: "Now speaking" });
    if (viewport.width > 760) {
      const diagramBox = await diagram.boundingBox();
      const textBox = await page.getByRole("tabpanel").boundingBox();
      expect(diagramBox!.x).toBeGreaterThanOrEqual(textBox!.x + textBox!.width);
    }
    if (viewport.width === 1366) {
      await expect(page.getByRole("navigation", { name: "Upload steps" })).toHaveCount(0);
      await expect(page.getByRole("combobox", { name: "Reading voice" })).not.toBeVisible();
      const explanation = await page.getByRole("tabpanel").boundingBox();
      expect(explanation!.y).toBeLessThan(480);
      await expect(page.getByRole("button", { name: "Start reading", exact: true })).toHaveCount(1);
    }
    await page.screenshot({ path: testInfo.outputPath("result-top.png") });
    const audio = page.getByRole("group", { name: "Audio controls" });
    await expect(audio).toBeAttached();
    expect(await audio.evaluate((el) => getComputedStyle(el).position)).toBe("static");
    const audioBox = await audio.boundingBox();
    const textTabs = await page.getByRole("tablist", { name: "Explanation layer" }).boundingBox();
    const speakingBox = await nowSpeaking.boundingBox();
    expect(audioBox!.y + audioBox!.height).toBeLessThanOrEqual(speakingBox!.y);
    expect(audioBox!.y + audioBox!.height).toBeLessThanOrEqual(textTabs!.y);
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Analyse another image" }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "Analyse another image" })).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath("reader-bottom.png") });
    await page.getByRole("radio", { name: "Review (teacher)" }).click();
    await page.getByText("Add values to calculate", { exact: true }).click();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Sign off and publish to students" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Sign off and publish to students" })).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath("review-bottom.png") });
    await page.getByRole("radio", { name: "Downloads", exact: true }).click();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Analyse another image" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Analyse another image" })).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath("downloads-bottom.png") });
  });
}

test("upload chooser and recent analyses remain reachable on a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await setupUpload(page);
  await page.goto("/try");
  await expect(page.getByRole("heading", { name: "Recent analyses" })).toBeAttached();
  await page.getByRole("button", { name: "Delete analysis layout-2" }).last().scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Choose a picture" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Choose a picture" })).toBeInViewport();
});


test("upload result reflows with larger text", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await setupUpload(page);
  await page.goto("/try?run=layout");
  await expect(page.getByRole("heading", { name: "3. Result" })).toBeVisible();
  await page.evaluate(() => document.documentElement.style.fontSize = "150%");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("radio", { name: "Review (teacher)" }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Sign off and publish to students" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Sign off and publish to students" })).toBeInViewport();
});


test("hiding the picture expands the explanation and showing it restores the columns", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await setupUpload(page);
  await page.goto("/try?run=layout");
  const panel = page.getByRole("tabpanel");
  const original = (await panel.boundingBox())!;
  const toggle = (await page.getByRole("button", { name: "Hide picture", exact: true }).boundingBox())!;
  await page.getByRole("button", { name: "Hide picture", exact: true }).click();
  await expect(page.getByRole("group", { name: "Diagram", exact: true })).toHaveCount(0);
  const expanded = (await panel.boundingBox())!;
  expect(expanded.width).toBeGreaterThan(original.width * 1.7);
  expect(expanded.x).toBe(original.x);
  const paragraph = (await panel.locator("p").first().boundingBox())!;
  expect(paragraph.width).toBeCloseTo(expanded.width, 0);
  const show = (await page.getByRole("button", { name: "Show picture", exact: true }).boundingBox())!;
  expect(show.x).toBeCloseTo(toggle.x, 0);
  expect(show.y).toBeCloseTo(toggle.y, 0);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Show picture", exact: true }).click();
  await expect(page.getByRole("group", { name: "Diagram", exact: true })).toBeVisible();
  expect((await panel.boundingBox())!.width).toBeCloseTo(original.width, 0);
});
