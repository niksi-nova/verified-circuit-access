import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { LibraryList, type CircuitSummary } from "@/components/LibraryList";
import { dataAvailable, getAllCircuits } from "@/lib/data";

export default function LibraryPage() {
  if (!dataAvailable()) {
    return (
      <ScreenShell header={<ScreenHeader brand back={{ href: "/", label: "Home" }} />}>
        <h1>Library</h1>
        <p>
          No circuit data found at <code>public/data</code>. Run{" "}
          <code>uv run python scripts/build_demo_data.py ...</code> then{" "}
          <code>npm run sync-data</code> (or rely on the symlink).
        </p>
      </ScreenShell>
    );
  }

  const circuits = getAllCircuits();
  const summaries: CircuitSummary[] = circuits.map((c) => ({
    id: c.id,
    componentCount: c.components.length,
    flaggedCount: c.flagged_count,
  }));

  return (
    <ScreenShell header={<ScreenHeader brand back={{ href: "/", label: "Home" }} />}>
      <LibraryList circuits={summaries} />
    </ScreenShell>
  );
}
