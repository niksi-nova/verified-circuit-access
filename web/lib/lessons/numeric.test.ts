import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getLesson } from "./data";

/** Plain series/parallel arithmetic — no simulator, just the textbook
 * formulas — checked against the `values` block authored alongside
 * each lesson's steps. */
function series(...resistances: number[]): number {
  return resistances.reduce((a, b) => a + b, 0);
}

function parallel(...resistances: number[]): number {
  return 1 / resistances.reduce((sum, r) => sum + 1 / r, 0);
}

function ngspiceAvailable(): boolean {
  try {
    execFileSync("ngspice", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const HAVE_NGSPICE = ngspiceAvailable();
if (!HAVE_NGSPICE) {
  console.warn("ngspice is not installed — skipping ngspice cross-checks, plain-arithmetic checks still run.");
}

/** Runs a small resistor network through ngspice's batch mode and
 * returns the source's DC current (ground is always node 0; the
 * source sits between node 1 and node 0). */
function simulateCurrent(voltage: number, resistorEdges: Array<[string, string, number]>): number {
  const lines = [
    "Lesson topology check",
    `V1 1 0 DC ${voltage}`,
    ...resistorEdges.map(([a, b, r], i) => `R${i + 1} ${a} ${b} ${r}`),
    ".control",
    "op",
    "print -i(v1)",
    ".endc",
    ".end",
  ];
  const dir = mkdtempSync(path.join(tmpdir(), "lesson-ngspice-"));
  const file = path.join(dir, "circuit.cir");
  writeFileSync(file, lines.join("\n"));
  const output = execFileSync("ngspice", ["-b", file], { encoding: "utf-8" });
  const match = output.match(/-i\(v1\)\s*=\s*([-\d.eE+]+)/);
  if (!match) throw new Error(`Could not find source current in ngspice output:\n${output}`);
  return Number(match[1]);
}

describe("easy-03-two-resistors-series: plain arithmetic", () => {
  const lesson = getLesson("easy-03-two-resistors-series")!;
  const v = lesson.values!;

  it("matches the series formula", () => {
    expect(series(v.r1_ohm, v.r2_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.current_A, 6);
    expect(v.current_A * v.r1_ohm).toBeCloseTo(v.v1_V, 6);
    expect(v.current_A * v.r2_ohm).toBeCloseTo(v.v2_V, 6);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "2", v.r1_ohm],
      ["2", "0", v.r2_ohm],
    ]);
    expect(current).toBeCloseTo(v.current_A, 3);
  });});

describe("easy-04-two-resistors-parallel: plain arithmetic", () => {
  const lesson = getLesson("easy-04-two-resistors-parallel")!;
  const v = lesson.values!;

  it("matches the parallel formula", () => {
    expect(parallel(v.r1_ohm, v.r2_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.r1_ohm).toBeCloseTo(v.i1_A, 6);
    expect(v.voltage_V / v.r2_ohm).toBeCloseTo(v.i2_A, 6);
    expect(v.i1_A + v.i2_A).toBeCloseTo(v.total_A, 6);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "0", v.r1_ohm],
      ["1", "0", v.r2_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 3);
  });});

describe("medium-03-series-parallel-a: plain arithmetic", () => {
  const lesson = getLesson("medium-03-series-parallel-a")!;
  const v = lesson.values!;

  it("matches series-then-parallel reduction", () => {
    expect(parallel(v.parallel_each_ohm, v.parallel_each_ohm)).toBeCloseTo(v.parallel_equivalent_ohm, 6);
    expect(series(v.series_ohm, v.parallel_equivalent_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.total_A, 6);
    expect(v.total_A / 2).toBeCloseTo(v.each_parallel_A, 6);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "2", v.series_ohm],
      ["2", "0", v.parallel_each_ohm],
      ["2", "0", v.parallel_each_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 3);
  });});

describe("medium-04-series-parallel-b: plain arithmetic", () => {
  const lesson = getLesson("medium-04-series-parallel-b")!;
  const v = lesson.values!;

  it("matches the two-branch parallel formula", () => {
    expect(parallel(v.upper_branch_ohm, v.lower_branch_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.total_A, 6);
    expect(v.voltage_V / v.upper_branch_ohm).toBeCloseTo(v.each_branch_A, 6);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "0", v.upper_branch_ohm],
      ["1", "0", v.lower_branch_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 3);
  });});

describe("hard-01-ladder-network: plain arithmetic", () => {
  const lesson = getLesson("hard-01-ladder-network")!;
  const v = lesson.values!;

  it("matches the multi-stage ladder reduction", () => {
    expect(parallel(v.r4_ohm, v.r5_ohm)).toBeCloseTo(v.r4_r5_parallel_ohm, 3);
    expect(series(v.r3_ohm, v.r4_r5_parallel_ohm)).toBeCloseTo(v.r3_plus_that_ohm, 3);
    expect(parallel(v.r2_ohm, v.r3_plus_that_ohm)).toBeCloseTo(v.with_r2_parallel_ohm, 2);
    expect(series(v.r1_ohm, v.with_r2_parallel_ohm)).toBeCloseTo(v.equivalent_ohm, 2);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.total_A, 3);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "2", v.r1_ohm],
      ["2", "0", v.r2_ohm],
      ["2", "3", v.r3_ohm],
      ["3", "0", v.r4_ohm],
      ["3", "0", v.r5_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 2);
  });});

describe("hard-02-balanced-bridge: plain arithmetic", () => {
  const lesson = getLesson("hard-02-balanced-bridge")!;
  const v = lesson.values!;

  it("matches the balanced-bridge reduction (bridge carries no current)", () => {
    expect(parallel(v.top_path_ohm, v.bottom_path_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.total_A, 6);
    expect(v.total_A / 2).toBeCloseTo(v.each_path_A, 6);
    expect(v.bridge_A).toBe(0);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice, including zero bridge current", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "2", 10],
      ["2", "0", 10],
      ["1", "3", 10],
      ["3", "0", 10],
      ["2", "3", v.bridge_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 3);
  });});

describe("hard-05-two-paths-pq: plain arithmetic", () => {
  const lesson = getLesson("hard-05-two-paths-pq")!;
  const v = lesson.values!;

  it("matches the two-path parallel formula", () => {
    expect(parallel(v.top_path_ohm, v.bottom_path_ohm)).toBeCloseTo(v.equivalent_ohm, 6);
    expect(v.voltage_V / v.equivalent_ohm).toBeCloseTo(v.total_A, 6);
    expect(v.voltage_V / v.top_path_ohm).toBeCloseTo(v.top_A, 6);
    expect(v.voltage_V / v.bottom_path_ohm).toBeCloseTo(v.bottom_A, 6);
  });

  it.skipIf(!HAVE_NGSPICE)("matches ngspice", () => {
    const current = simulateCurrent(v.voltage_V, [
      ["1", "0", v.top_path_ohm],
      ["1", "0", v.bottom_path_ohm],
    ]);
    expect(current).toBeCloseTo(v.total_A, 3);
  });});
