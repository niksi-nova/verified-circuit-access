"use client";

import { Localized } from "@/lib/i18n/Localized";

import * as Switch from "@radix-ui/react-switch";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircuitClient } from "@/components/circuit/CircuitClient";
import switchStyles from "@/components/ui/Switch.module.css";
import { EngineStatus } from "@/components/EngineStatus";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { Button } from "@/components/ui/Button";
import { UploadIcon } from "@/components/ui/icons";
import { api, useEngineStatus } from "@/lib/engine";
import type { Circuit } from "@/lib/types";
import styles from "./TryFlow.module.css";

const STEPS = [
  { num: 1, label: "Choose picture" },
  { num: 2, label: "Reading it" },
  { num: 3, label: "Result" },
];

const EXAMPLE_DRAG_TYPE = "application/x-braille-press-example";
const EXAMPLES = ["002", "003", "014", "015", "019", "085", "095"];
const LAYERS = ["layer1", "layer2", "layer3", "all"];
const STAGES: Record<string, string> = {
  read_image: "Reading the image",
  detect_components: "Detecting components",
  detect_crossings: "Detecting wire crossings",
  orientation: "Reading component orientation",
  netting: "Tracing wires and building nets",
  rule_checks: "Checking circuit rules",
  verifier: "Scoring parts for review",
  explanation: "Building the explanation",
};

interface Run {
  sha256: string;
  timestamp: string;
  duration_seconds: number;
}

interface Result {
  result: Circuit;
  from_saved: boolean;
  saved_timestamp: string;
}

interface Job extends Partial<Result> {
  status: "queued" | "running" | "done" | "error" | "cancelled";
  stage: string | null;
  elapsed_seconds: number;
  error?: string;
}

function tryUrl(run: string | null, job?: string) {
  if (!run) return "/try";
  const query = new URLSearchParams({ run });
  if (job) query.set("job", job);
  return `/try?${query}`;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function typicalDuration(runs: Run[]) {
  const times = runs.map((run) => run.duration_seconds).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  return times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
}

export function TryFlow() {
  const params = useSearchParams();
  const run = params.get("run");
  const jobId = params.get("job");
  const engine = useEngineStatus();
  const [runs, setRuns] = useState<Run[]>([]);
  const [useSaved, setUseSaved] = useState(true);
  const [progress, setProgress] = useState<Job>();
  const [result, setResult] = useState<(Result & { run: string })>();
  const [pending, setPending] = useState<{ name: string; load: () => Promise<Blob> }>();
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const uploadInFlight = useRef(false);
  const ready = engine === "ready";

  useEffect(() => {
    if (!ready) return;
    let active = true;
    void api<Run[]>("runs").then((list) => { if (active) setRuns(list); }, () => {});
    return () => { active = false; };
  }, [ready, result]);

  useEffect(() => {
    if (!ready || !run || (!jobId && result?.run === run)) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    async function load() {
      try {
        if (!jobId) {
          const saved = await api<Result>(`runs/${run}`, { signal: controller.signal });
          if (active && run) setResult({ ...saved, run });
          return;
        }
        const job = await api<Job>(`jobs/${jobId}`, { signal: controller.signal });
        if (!active || !run) return;
        setProgress(job);
        if (job.status === "done" && job.result && job.saved_timestamp) {
          setResult({
            run,
            result: job.result,
            from_saved: Boolean(job.from_saved),
            saved_timestamp: job.saved_timestamp,
          });
          setCancelling(false);
          window.history.replaceState(null, "", tryUrl(run));
        } else if (job.status === "error" || job.status === "cancelled") {
          setCancelling(false);
          if (job.error) setError(job.error);
          if (job.status === "cancelled") setNotice("Analysis cancelled.");
          window.history.replaceState(null, "", tryUrl(null));
        } else {
          timer = setTimeout(load, 350);
        }
      } catch (cause) {
        if (!active) return;
        setError(message(cause));
        setCancelling(false);
        window.history.replaceState(null, "", tryUrl(jobId ? run : null));
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [ready, run, jobId, result]);

  const current = ready && !busy && !jobId && result?.run === run ? result : undefined;
  const currentCircuit = useMemo(() => current ? {
    ...current.result,
    image_url: `/api/runs/${run}/image?v=${encodeURIComponent(current.saved_timestamp)}`,
  } : undefined, [current, run]);
  useEffect(() => {
    if (current) heading.current?.focus();
  }, [current]);

  async function submit(getImage: () => Promise<Blob>, saved: boolean) {
    if (!ready || uploadInFlight.current || jobId) return;
    uploadInFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress(undefined);
    try {
      const image = await getImage();
      if (image.size > 10 * 1024 * 1024) throw new Error("The image is larger than 10 MB.");
      const form = new FormData();
      form.set("file", image);
      form.set("use_saved", String(saved));
      const job = await api<{ job_id: string; sha256: string }>("analyze", {
        method: "POST",
        body: form,
      });
      setResult(undefined);
      setPending(undefined);
      window.history.pushState(null, "", tryUrl(job.sha256, job.job_id));
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
      uploadInFlight.current = false;
    }
  }

  function selectImage(name: string, load: () => Promise<Blob>) {
    setError("");
    setPending({ name, load });
    if (ready) void submit(load, useSaved);
  }

  function selectExample(id: string) {
    selectImage(`Example ${id}`, () => fetchImage(`/api/examples/${id}`));
  }

  async function fetchImage(url: string) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("The image could not be opened.");
    return response.blob();
  }

  async function cancel() {
    setCancelling(true);
    try {
      await api(`jobs/${jobId}/cancel`, { method: "POST" });
    } catch (cause) {
      setError(message(cause));
      setCancelling(false);
    }
  }

  async function deleteRun(id: string) {
    setError("");
    try {
      await api(`runs/${id}`, { method: "DELETE" });
      if (run === id) reset();
      setRuns((list) => list.filter((entry) => entry.sha256 !== id));
      setNotice("Saved analysis deleted.");
    } catch (cause) {
      setError(message(cause));
    }
  }

  function reset() {
    setResult(undefined);
    setPending(undefined);
    setError("");
    setNotice("");
    window.history.pushState(null, "", tryUrl(null));
  }

  const progressLabel = busy ? "Sending image to the local engine"
    : progress?.status === "queued" ? "Waiting for the current analysis to finish"
    : STAGES[progress?.stage ?? ""] ?? "Waiting for the engine";

  const step = current && run ? 3 : busy || jobId ? 2 : 1;

  return <Localized>{(
    <ScreenShell
      scrollable
      header={
        <ScreenHeader
          back={{ href: "/", label: "Home" }}
          title={current ? "Circuit result" : "Add a circuit"}
          compactPreferences={!!current}
          extra={<EngineStatus />}
        />
      }
    >
      <div className={styles.wrap}>
        {!current && <nav aria-label="Upload steps" className={styles.stepNav}>
          {STEPS.map((s) => (
            <span key={s.num} className={styles.stepItem} aria-current={s.num === step ? "step" : undefined}>
              <span className={styles.stepNum}>{s.num}</span>
              {s.label}
            </span>
          ))}
        </nav>}

        <div className={styles.status} role="status" aria-live="polite">
          {engine === "offline" ? "The local analysis engine is offline."
            : engine === "starting" ? "The local analysis engine is starting."
            : notice}
        </div>
        {error && <p className={styles.alert} role="alert">{error}</p>}

        <div className={styles.panelFrame}>
          {ready && (busy || jobId) ? (
            <section className={styles.panel} aria-labelledby="reading-heading">
              <h2 id="reading-heading">2. Reading the circuit</h2>
              <p role="status" aria-live="polite">{cancelling ? "Cancelling analysis…" : progressLabel}</p>
              <p>Elapsed: {progress?.elapsed_seconds ?? 0} seconds.</p>
              {runs.length > 0 && <p>Usually about {Math.round(typicalDuration(runs))} seconds.</p>}
              <Button variant="secondary" disabled={!jobId || cancelling} onClick={cancel}>Cancel</Button>
            </section>
          ) : current && run ? (
            <section className={styles.panel} aria-labelledby="result-heading">
              <div className={styles.resultIntro}>
                <h2 id="result-heading" ref={heading} tabIndex={-1}>3. Result</h2>
                <p className={styles.banner}>Machine-read, not yet checked by a teacher</p>
              </div>
              <CircuitClient
                key={`${run}:${current.saved_timestamp}`}
                embedded
                circuit={currentCircuit!}
                textDownloads={Object.fromEntries(LAYERS.map((layer) => [layer, `/api/runs/${run}/text/${layer}`]))}
                verifierNote={`Verifier source: ${current.result.verifier_source ?? "unavailable"}`}
              />
              <details className={styles.analysisDetails}>
                <summary>Analysis details</summary>
                {current.from_saved && (
                  <div className={styles.savedResult}>
                    <p>Saved result from {new Date(current.saved_timestamp).toLocaleString()}.</p>
                    <Button variant="secondary" onClick={() => submit(() => fetchImage(`/api/runs/${run}/image`), false)}>
                      Run again
                    </Button>
                  </div>
                )}
                {current.result.warnings?.map((warning) => <p key={warning}>{warning}</p>)}
              </details>
              <Button variant="secondary" onClick={reset}>Analyse another image</Button>
            </section>
          ) : ready && run ? (
            <p role="status">Opening saved analysis…</p>
          ) : (
            <section className={styles.panel} aria-labelledby="add-heading">
              <h2 id="add-heading">1. Add an image</h2>
              <div
                className={styles.drop}
                data-dragging={dragging}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  const file = event.dataTransfer.files[0];
                  if (file) {
                    selectImage(file.name, async () => file);
                    return;
                  }
                  const example = event.dataTransfer.getData(EXAMPLE_DRAG_TYPE);
                  if (EXAMPLES.includes(example)) selectExample(example);
                }}
                onPaste={(event) => {
                  const file = event.clipboardData.files[0];
                  if (file) {
                    event.preventDefault();
                    selectImage(file.name || "Clipboard image", async () => file);
                  }
                }}
              >
                <div className={styles.dropActions}>
                  <Button variant="primary" onClick={() => input.current?.click()}>
                    <UploadIcon width={20} height={20} />
                    Choose a picture
                  </Button>
                  <input
                    hidden ref={input} type="file" accept="image/png,image/jpeg,.jpg,.jpeg,.png"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (file) selectImage(file.name, async () => file);
                    }}
                  />
                </div>
                <p>Or drop a textbook photo or scan here (PNG, JPEG), up to 10 MB. You can also focus the button and paste from the clipboard.</p>
              </div>

              {pending && (
                <div>
                  <p role="status">{pending.name} selected. {ready ? "Ready to send." : "Waiting for the local engine."}</p>
                  <Button variant="secondary" disabled={!ready} onClick={() => submit(pending.load, useSaved)}>
                    Analyse selected image
                  </Button>
                </div>
              )}

              <div className={styles.scrollArea}>
                <h3>Or try one of {EXAMPLES.length} example figures:</h3>
                <ul className={styles.examples}>
                  {EXAMPLES.map((id) => (
                    <li key={id}>
                      <button type="button" className={styles.exampleBtn} onClick={() => selectExample(id)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/examples/${id}`} alt="" draggable
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "copy";
                            event.dataTransfer.setData(EXAMPLE_DRAG_TYPE, id);
                          }}
                          width={108} height={76} />
                        Example {id}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className={switchStyles.group}>
                  <Switch.Root id="use-saved" className={switchStyles.switchRoot} checked={useSaved} onCheckedChange={setUseSaved}>
                    <Switch.Thumb className={switchStyles.switchThumb} />
                  </Switch.Root>
                  <label htmlFor="use-saved">Use the saved result if this image was analysed before</label>
                </div>

                {ready && (
                  <section className={styles.recent} aria-labelledby="recent-heading">
                    <h3 id="recent-heading">Recent analyses</h3>
                    {runs.length === 0 ? <p>No saved analyses.</p> : (
                      <ul>
                        {runs.map((entry) => (
                          <li key={entry.sha256}>
                            <a href={tryUrl(entry.sha256)}>
                              {new Date(entry.timestamp).toLocaleString()} ({entry.sha256.slice(0, 8)})
                            </a>{" "}
                            <button type="button" disabled={Boolean(jobId) || busy} aria-label={`Delete analysis ${entry.sha256.slice(0, 8)}`} onClick={() => deleteRun(entry.sha256)}>
                              Delete
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </ScreenShell>
  )}</Localized>;
}
