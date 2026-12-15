"""Optional local OCR suggestions. No OCR output becomes a confirmed label."""

from __future__ import annotations

import csv
import io
import math
import re
import shutil
import subprocess

from PIL import Image

_PREFIXES = {
    "pmos": "M",
    "nmos": "M",
    "npn": "Q",
    "pnp": "Q",
    "resistor": "R",
    "capacitor": "C",
    "inductor": "L",
    "voltage": "V",
    "current": "I",
    "diode": "D",
}


def label_candidates(image: Image.Image, components: list[dict]) -> list[dict]:
    if not shutil.which("tesseract"):
        return []
    stream = io.BytesIO()
    image.save(stream, format="PNG")
    try:
        result = subprocess.run(
            ["tesseract", "stdin", "stdout", "--psm", "11", "tsv"],
            input=stream.getvalue(),
            capture_output=True,
            timeout=20,
            check=True,
        )
        return match_labels(result.stdout.decode(), components)
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def match_labels(tsv: str, components: list[dict]) -> list[dict]:
    candidates = []
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t"):
        text = row.get("text", "").strip()
        if not re.fullmatch(r"[MQRCLVID][0-9]{1,3}", text):
            continue
        try:
            confidence = float(row["conf"])
            x, y, w, h = (float(row[key]) for key in ("left", "top", "width", "height"))
        except (KeyError, ValueError):
            continue
        if confidence < 60:
            continue
        distances = []
        for part in components:
            box = part.get("bbox")
            if not box or _PREFIXES.get(part["category"]) != text[0]:
                continue
            dx = max(box["x"] - (x + w / 2), 0, x + w / 2 - box["x"] - box["width"])
            dy = max(box["y"] - (y + h / 2), 0, y + h / 2 - box["y"] - box["height"])
            distance = math.hypot(dx, dy) / max(box["width"], box["height"], 1)
            distances.append((distance, part["id"]))
        distances.sort()
        if not distances or distances[0][0] > 1.5:
            continue
        if len(distances) > 1 and distances[1][0] - distances[0][0] < 0.35:
            continue
        candidates.append(
            {
                "component_id": distances[0][1],
                "label": text,
                "confidence": round(confidence / 100, 3),
                "source": "tesseract",
                "confirmed": False,
            }
        )
    # Ambiguous repeats are withheld, rather than assigned arbitrarily.
    return [
        c
        for c in candidates
        if sum(
            other["component_id"] == c["component_id"] or other["label"] == c["label"]
            for other in candidates
        )
        == 1
    ]
