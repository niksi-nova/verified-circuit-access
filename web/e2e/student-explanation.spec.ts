import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Circuit } from "../lib/types";

const run = "b".repeat(64);

test("grounded student text, narration, refresh and teacher labels work together", async ({ page }, testInfo) => {
  const circuits: Circuit[] = JSON.parse(await readFile(path.resolve("../demo/data/circuits.json"), "utf8"));
  const circuit = { ...circuits.find((c) => c.id === "015")!, image_url: `/api/runs/${run}/image` };
  expect(circuit.student_explanation).toBeTruthy();
  await page.clock.install();
  await page.addInitScript(() => {
    // Keep health responses immediate while advancing the narration clock;
    // otherwise a simulated 5s jump can abort a routed request after 2.5s.
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (typeof input === "string" && input === "/api/health") {
        return Promise.resolve(new Response(JSON.stringify({ status: "ready" }), { headers: { "Content-Type": "application/json" } }));
      }
      return originalFetch(input, init);
    };
    let current: SpeechSynthesisUtterance | null = null;
    let paused = false;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string;
      constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [
        { name: "Rishi", lang: "en-IN", voiceURI: "rishi" },
        { name: "Samantha", lang: "en-US", voiceURI: "samantha" },
      ],
      speak: (utterance: SpeechSynthesisUtterance) => {
        current = utterance;
        document.documentElement.dataset.spoken = utterance.text;
        document.documentElement.dataset.spokenVoice = utterance.voice?.name ?? "default";
      },
      cancel: () => { current = null; }, pause: () => { paused = true; },
      resume: () => { paused = false; }, get paused() { return paused; },
    } });
    window.addEventListener("finish-student-speech", () => current?.onend?.(new Event("end") as SpeechSynthesisEvent));
  });
  await page.route("**/api/narration/voices", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ready" } }));
  await page.route("**/api/runs", (route) => route.fulfill({ json: [] }));
  await page.route(`**/api/runs/${run}`, (route) => route.fulfill({ json: { result: circuit, from_saved: true, saved_timestamp: "2026-12-15T00:00:00Z" } }));
  const image = await readFile(path.resolve("../data/image2net/images/015.png"));
  await page.route(`**/api/runs/${run}/image?*`, (route) => route.fulfill({ body: image, contentType: "image/png" }));
  await page.route(`**/api/runs/${run}/explanation`, async (route) => {
    const request = route.request().postDataJSON();
    if (request.labels) {
      expect(request.labels.C1).toBe("VBIAS");
      await route.fulfill({ json: { ...circuit, confirmed_labels: request.labels } });
    } else {
      await route.fulfill({ json: { ...circuit, student_explanation: { ...circuit.student_explanation, source: "gemini", status: "accepted", model: "test" } } });
    }
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/try?run=${run}`);
  await page.getByText("Reading options", { exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toHaveValue("samantha");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download braille (.brf)", exact: true }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("circuit-015.brf");
  expect(await readFile((await download.path())!, "ascii")).toBe(circuit.braille!.brf);
  await page.getByRole("button", { name: "Start reading", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-spoken-voice", "Samantha");
  const speaking = page.getByRole("region", { name: "Now speaking" }).getByRole("status");
  await expect(speaking).toHaveText("Big picture");
  await page.evaluate(() => window.dispatchEvent(new Event("finish-student-speech")));
  await page.clock.runFor(2500);
  const text = await speaking.innerText();
  expect(circuit.student_explanation!.sections.flatMap((s) => s.sentences).some((fact) => fact.text === text)).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("data-spoken", text);
  await page.evaluate(() => window.dispatchEvent(new Event("finish-student-speech")));
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.runFor(5000);
  await expect(speaking).toHaveText(text);
  const note = page.getByRole("region", { name: "Student explanation", exact: true });
  const tabs = page.getByRole("tablist", { name: "Explanation layer", exact: true });
  expect((await note.boundingBox())!.y).toBeGreaterThan((await tabs.boundingBox())!.y);
  await page.getByRole("button", { name: "Simplify explanation" }).click();
  await expect(page.getByText(/Explanation arranged from the extracted circuit/)).toBeVisible();
  await page.getByRole("radio", { name: "Review (teacher)" }).click();
  await page.getByText("Confirm labels from the drawing", { exact: true }).click();
  await page.getByRole("textbox", { name: "Drawing label for C1" }).fill("VBIAS");
  await page.getByRole("button", { name: "Save checked labels" }).click();
  await expect(page.getByRole("button", { name: "Save checked labels" })).toBeEnabled();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("teacher-labels.png"), fullPage: true });
  await page.getByRole("radio", { name: "Reader (student)" }).click();
  await page.getByText("Reading options", { exact: true }).click();
  await page.getByRole("combobox", { name: "Reading voice" }).selectOption("rishi");
  await page.reload();
  await page.getByText("Reading options", { exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Reading voice" })).toHaveValue("rishi");
  await page.getByRole("button", { name: "Start reading", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-spoken-voice", "Rishi");
  expect(errors).toEqual([]);
});

test("system voice changes produce playable audio in the selected voice", async ({ page, request }) => {
  const inventory = await request.get("/api/narration/voices");
  const voices: { name: string; voiceURI: string }[] = inventory.ok() ? await inventory.json() : [];
  test.skip(!voices.some((voice) => voice.name === "Samantha") || !voices.some((voice) => voice.name === "Rishi"), "Local macOS system voices are not installed.");
  const circuits: Circuit[] = JSON.parse(await readFile(path.resolve("../demo/data/circuits.json"), "utf8"));
  const circuit = circuits.find((entry) => entry.id === "015")!;
  await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ready" } }));
  await page.route("**/api/runs", (route) => route.fulfill({ json: [] }));
  await page.route(`**/api/runs/${run}`, (route) => route.fulfill({ json: { result: circuit, from_saved: true, saved_timestamp: "2026-12-15T00:00:00Z" } }));
  await page.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return original.call(this).then(() => {
        document.documentElement.dataset.mediaStarts = String(Number(document.documentElement.dataset.mediaStarts ?? 0) + 1);
      });
    };
  });
  await page.goto(`/try?run=${run}`);
  await page.getByText("Reading options", { exact: true }).click();
  const chooser = page.getByRole("combobox", { name: "Reading voice" });
  await expect(chooser).toHaveValue("native:Samantha");
  for (const voice of ["Samantha", "Rishi"]) {
    const starts = await page.evaluate(() => Number(document.documentElement.dataset.mediaStarts ?? 0));
    const responseEvent = page.waitForResponse((response) => response.url().endsWith("/api/narration") && response.request().method() === "POST");
    await chooser.selectOption(`native:${voice}`);
    await page.getByRole("button", { name: "Test voice", exact: true }).click();
    const response = await responseEvent;
    expect(response.request().postDataJSON().voice).toBe(voice);
    expect(response.ok()).toBe(true);
    const bytes = await response.body();
    expect(bytes.subarray(0, 4).toString()).toBe("RIFF");
    expect(bytes.length).toBeGreaterThan(4096);
    await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.mediaStarts ?? 0))).toBeGreaterThan(starts);
    await expect(page.getByRole("region", { name: "Now speaking" }).getByRole("alert")).toHaveCount(0);
  }
});
