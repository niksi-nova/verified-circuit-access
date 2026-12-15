import { plainName } from "@/lib/plainNames";
import type { Circuit, CircuitComponent } from "@/lib/types";

const amplifierTypes = new Set([
  "diff-amp",
  "differential-amplifier",
  "single-end-amp",
  "single-input-single-end-amp",
]);

const resistorNetworkTypes = new Set(["resistor", "voltage", "current", "voltage-lines"]);

const partNames = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

function describeDifferentialStage(
  parts: Pick<CircuitComponent, "id" | "category">[],
  netlist: Circuit["netlist"],
  pairs: ExplanationBlock[],
  mirrors: ExplanationBlock[],
) {
  const terminals = new Map<string, string>();
  for (const net of netlist?.nets ?? []) {
    for (const end of net.endpoints ?? []) {
      terminals.set(`${end.component_id}:${end.terminal_name}`, net.name);
    }
  }
  const netOf = (id: string, terminal: string) => terminals.get(`${id}:${terminal}`);
  const category = (id: string) => parts.find((part) => part.id === id)?.category;

  for (const { components: [a, b], nets: [tail] } of pairs) {
    const inputType = category(a);
    if (!tail || (inputType !== "pmos" && inputType !== "nmos") ||
        category(b) !== inputType) continue;
    const gateA = netOf(a, "Gate");
    const gateB = netOf(b, "Gate");
    const drainA = netOf(a, "Drain");
    const drainB = netOf(b, "Drain");
    if (!gateA || !gateB || !drainA || !drainB ||
        new Set([gateA, gateB, drainA, drainB, tail]).size !== 5 ||
        netOf(a, "Source") !== tail || netOf(b, "Source") !== tail) continue;

    const loadType = inputType === "pmos" ? "nmos" : "pmos";
    for (const { components } of mirrors) {
      if (components.length !== 2 || components.some((id) => category(id) !== loadType)) continue;
      const reference = components.find((id) => {
        const gate = netOf(id, "Gate");
        return gate && gate === netOf(id, "Drain");
      });
      const load = components.find((id) => id !== reference);
      if (!reference || !load) continue;
      const referenceNet = netOf(reference, "Drain");
      const outputNet = netOf(load, "Drain");
      if (!referenceNet || !outputNet || outputNet === referenceNet ||
          ![drainA, drainB].includes(referenceNet) || ![drainA, drainB].includes(outputNet)) continue;

      const bias = parts.find(({ id, category: type }) => {
        const gate = netOf(id, "Gate");
        return id !== a && id !== b && type === inputType &&
          netOf(id, "Drain") === tail && gate &&
          ![tail, gateA, gateB, drainA, drainB].includes(gate);
      });
      const outputPart = outputNet === drainA ? a : b;
      const biasText = bias ? ` ${bias.id} appears to supply the pair’s shared bias current.` : "";
      return `The detected wiring suggests a CMOS differential amplifier stage with a single output. ${a} and ${b} steer current between two branches in response to the difference between their input voltages. ${reference} and ${load} form a current mirror that combines the branch signals at the likely output, where ${outputPart} and ${load} meet.${biasText}`;
    }
  }
}

type ExplanationBlock = Circuit["explanation"]["layer2_blocks"][number];

export function summarizeCircuit(circuit: {
  components: Pick<CircuitComponent, "id" | "category">[];
  netlist?: Circuit["netlist"];
  explanation: Circuit["explanation"];
}) {
  const categories = [...new Set(circuit.components.map((part) => part.category))];
  const count = circuit.components.length;
  const contents = count
    ? `The machine detected ${count} ${count === 1 ? "part" : "parts"}. Part types include ${partNames.format(categories.map(plainName))}.`
    : "The machine did not detect any parts.";

  // Match the evidence-backed sentences emitted by build_layer2. This also
  // works with saved results that predate the summary and lack a raw netlist.
  const blocks = circuit.explanation.layer2_blocks.filter((block) => block.components.length > 0);
  const pairs = blocks.filter(({ text }) => text.endsWith("a possible differential pair."));
  const mirrors = blocks.filter(({ text }) => text.endsWith("a possible current mirror."));
  const stage = describeDifferentialStage(circuit.components, circuit.netlist, pairs, mirrors);
  if (stage) return { contents, purpose: stage };

  const functions: string[] = [];
  if (pairs.length) {
    functions.push(`${pairs[0].components.join(" and ")} may respond to the difference between two input signals.`);
  }
  if (mirrors.length) {
    functions.push(`${mirrors[0].components.join(" and ")} may use the current in one branch to set the current in another.`);
  }
  if (categories.some((category) => amplifierTypes.has(category))) {
    functions.push("The machine detected an amplifier symbol, which suggests part of the circuit is designed to strengthen a signal.");
  }

  if (categories.includes("resistor") && categories.length > 1 &&
      categories.every((category) => resistorNetworkTypes.has(category))) {
    return {
      contents,
      purpose: "This appears to be a powered resistor network. Its resistors help set how much current flows and how voltage is distributed.",
    };
  }

  const purpose = functions.length
    ? `${functions.join(" ")} The overall purpose is still uncertain from the detected wiring alone.`
    : "The detected parts and wiring do not give enough evidence to tell what the whole circuit does.";

  return { contents, purpose };
}
