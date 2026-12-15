import { expect, it } from "vitest";
import { summarizeCircuit } from "./circuitSummary";
import type { Circuit, ExplanationSentence } from "./types";

function summarize(categories: string[], blocks: ExplanationSentence[] = [], netlist?: Circuit["netlist"]) {
  return summarizeCircuit({
    components: categories.map((category, index) => ({ id: `C${index + 1}`, category })),
    netlist,
    explanation: { layer1_overview: [], layer2_blocks: blocks, layer3_details: [] },
  });
}

it("counts detected parts, names each type once, and leaves unsupported purpose uncertain", () => {
  const result = summarize(["resistor", "resistor", "capacitor"]);
  expect(result.contents).toBe("The machine detected 3 parts. Part types include resistor and capacitor.");
  expect(result.purpose).toContain("do not give enough evidence");
});

it("explains the possible function of a sourced circuit block in plain language", () => {
  const result = summarize(["nmos", "nmos"], [{
    text: "C1 and C2 share a source net but have different gate nets: a possible differential pair.",
    components: ["C1", "C2"],
    nets: ["net1"],
  }]);
  expect(result.purpose).toContain("difference between two input signals");
  expect(result.purpose).toContain("overall purpose is still uncertain");
});

it("describes an amplifier symbol without declaring the whole circuit an amplifier", () => {
  expect(summarize(["diff-amp"]).purpose).toContain("part of the circuit is designed to strengthen a signal");
});

it("combines connected blocks into a stage and identifies the likely output", () => {
  const blocks = [
    { text: "a possible differential pair.", components: ["C1", "C2"], nets: ["tail"] },
    { text: "a possible current mirror.", components: ["C3", "C4"], nets: ["reference", "ground"] },
  ];
  const nets = Object.entries({
    tail: ["C1.Source", "C2.Source", "C5.Drain"],
    reference: ["C1.Drain", "C3.Drain", "C3.Gate", "C4.Gate"],
    output: ["C2.Drain", "C4.Drain"],
    ground: ["C3.Source", "C4.Source"],
    inputA: ["C1.Gate"],
    inputB: ["C2.Gate"],
    bias: ["C5.Gate"],
  }).map(([name, endpoints]) => ({
    name,
    endpoints: endpoints.map((endpoint) => {
      const [component_id, terminal_name] = endpoint.split(".");
      return { component_id, terminal_name };
    }),
  }));
  const parts = ["pmos", "pmos", "nmos", "nmos", "pmos"];
  const netlist = { components: [], nets };
  const result = summarize(parts, blocks, netlist);
  expect(result.purpose).toContain("CMOS differential amplifier stage with a single output");
  expect(result.purpose).toContain("where C2 and C4 meet");
  expect(result.purpose).toContain("C5 appears to supply");

  const disconnected = summarize(parts, blocks, {
    ...netlist,
    nets: nets.filter((net) => net.name !== "output"),
  });
  expect(disconnected.purpose).not.toContain("single output");
});
