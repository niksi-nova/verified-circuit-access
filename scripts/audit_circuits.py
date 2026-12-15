"""Audit saved evaluation predictions and optionally rerun named diagrams.

This never changes weights, evaluation data, or saved uploads.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from vca.api.engine import PIPELINE_RUN_DEFAULT, VERIFIER_RUN_DEFAULT  # noqa: E402
from vca.explain.build import build_circuit_record  # noqa: E402
from vca.explain.verifier_source import load_oof  # noqa: E402


def audit_saved(pipeline: Path, verifier: Path) -> dict:
    metrics = json.loads((pipeline / "metrics.json").read_text())
    verifier_metrics = json.loads((verifier / "metrics.json").read_text())
    oof = load_oof(verifier)
    rows = []
    for path in sorted((pipeline / "predictions").glob("*.json")):
        pred = json.loads(path.read_text())
        score = pred["score"]
        probs = {cid: p for (circuit, cid), p in oof.items() if circuit == path.stem}
        record = build_circuit_record(pred, probs, "", None)
        flagged = {
            c["id"]
            for c in record["components"]
            if c["flags"]["level"] == "needs check"
        }
        erroneous = {
            e["pred_component"] for e in score["errors"] if e.get("pred_component")
        }
        # Isomorphism permits arbitrary net names. Report rail-name loss separately.
        lost_rails = [
            {"predicted_net": a, "reference_net": b}
            for a, b in score["alignment"]["net_map"].items()
            if b.upper() in {"VDD", "GND"} and a.upper() != b.upper()
        ]
        rows.append(
            {
                "id": path.stem,
                "component_count_match": score["components_true"]
                == score["components_pred"],
                "graph_isomorphic": score["graph_isomorphism"],
                "connection_precision": score["connection_precision"],
                "connection_recall": score["connection_recall"],
                "error_types": dict(
                    Counter(
                        e.get("kind", e.get("type", "unspecified"))
                        for e in score["errors"]
                    )
                ),
                "error_components": sorted(erroneous),
                "flagged_components": sorted(flagged),
                "unflagged_error_components": sorted(erroneous - flagged),
                "lost_rail_names": lost_rails,
            }
        )
    return {
        "scope": "Saved evaluation results; not a new independent test set.",
        "pipeline_run": str(pipeline),
        "verifier_run": str(verifier),
        "summary": {
            key: metrics[key]
            for key in (
                "circuits",
                "component_count_match",
                "graph_isomorphism_accuracy",
                "macro_connection_precision",
                "macro_connection_recall",
            )
        },
        "verifier": verifier_metrics["verifier_oof"],
        "circuits_with_lost_rail_names": sum(bool(r["lost_rail_names"]) for r in rows),
        "unflagged_error_components": sum(
            len(r["unflagged_error_components"]) for r in rows
        ),
        "per_circuit": rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out", type=Path, default=ROOT / "results/audit/circuit-accuracy.json"
    )
    parser.add_argument(
        "--live", default="", help="Comma-separated evaluation circuit IDs"
    )
    args = parser.parse_args()
    report = audit_saved(ROOT / PIPELINE_RUN_DEFAULT, ROOT / VERIFIER_RUN_DEFAULT)
    if args.live:
        os.environ["VCA_EXPLANATION_PROVIDER"] = "offline"
        from eval_pipeline import score_netlists
        from PIL import Image

        from vca.api.engine import Engine
        from vca.data.image2net import load_validation_netlist
        from vca.schemas.netlist import Netlist

        engine = Engine(ROOT)
        report["live"] = []
        for cid in args.live.split(","):
            image_path = ROOT / f"data/image2net/images/{cid}.png"
            with Image.open(image_path) as image:
                record = engine.analyze(
                    image.convert("RGB"),
                    hashlib.sha256(image_path.read_bytes()).hexdigest(),
                    "png",
                )
            (truth,) = load_validation_netlist(
                ROOT / f"data/image2net/golden/{cid}.json"
            )
            score = score_netlists(
                cid, Netlist.model_validate(record["netlist"]), truth, 5
            )
            report["live"].append(score)
            print(
                (
                    f"Live {cid}: isomorphic={score['graph_isomorphism']}, "
                    f"precision={score['connection_precision']:.3f}, "
                    f"recall={score['connection_recall']:.3f}"
                ),
                flush=True,
            )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2) + "\n")
    print(
        json.dumps(
            {
                key: report[key]
                for key in (
                    "summary",
                    "circuits_with_lost_rail_names",
                    "unflagged_error_components",
                )
            },
            indent=2,
        )
    )
    print(f"Saved {args.out}")


if __name__ == "__main__":
    main()
