
import { Localized } from "@/lib/i18n/Localized";
import { OutputStatus } from "@/components/OutputStatus";
import { ScreenHeader } from "@/components/ScreenHeader";
import { getAllCircuits, getStatus } from "@/lib/data";
import type { MetricsBlock } from "@/lib/types";
import styles from "./page.module.css";

const EVALUATIONS_NOT_RUN = [
  "Comparison with a general-purpose vision model",
  "Evaluation on a textbook test set",
  "A comprehension evaluation with real readers",
  "Testing with blind students and teachers",
];

function MetricsTable({ title, block }: { title: string; block: MetricsBlock }) {
  if (block === "not available") {
    return <Localized>{(
      <section>
        <h2>{title}</h2>
        <p>not available</p>
      </section>
    )}</Localized>;
  }
  const entries = Object.entries(block).filter(([, v]) => typeof v !== "object");
  return <Localized>{(
    <section>
      <h2>{title}</h2>
      <table className={styles.table}>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <th scope="row">{key}</th>
              <td>{String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )}</Localized>;
}

export default function StatusPage() {
  const status = getStatus();
  const circuits = getAllCircuits();

  return <Localized>{(
    <div className={styles.page}>
      <ScreenHeader back={{ href: "/", label: "Home" }} title="Status" />
      <div className={styles.wrap}>
      <p>
        Every number below comes from a saved metrics file written by a real run (see{" "}
        <code>status.json</code>). Nothing here is estimated or hard-coded.
      </p>

      {!status ? (
        <p>not available — run <code>scripts/build_demo_data.py</code> first.</p>
      ) : (
        <>
          <MetricsTable title="Netlist pipeline" block={status.pipeline} />
          <MetricsTable title="Error checker (verifier)" block={status.verifier} />
          <MetricsTable title="Symbol detector" block={status.detector} />
          <MetricsTable title="Wire crossing detector" block={status.crossing} />

          <div className={styles.note}>
            <p>{status.verifier_note}</p>
          </div>
        </>
      )}

      <OutputStatus
        libraryBraille={circuits.some((circuit) => Boolean(circuit.braille))}
        libraryTactile={circuits.some((circuit) => Boolean(circuit.tactile))}
      />

      <h2>Evaluations still to run</h2>
      <ul className={styles.notRunList}>
        {EVALUATIONS_NOT_RUN.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      </div>
    </div>
  )}</Localized>;
}
