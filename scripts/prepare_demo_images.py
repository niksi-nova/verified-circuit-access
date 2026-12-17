"""Collect local circuit images into data/demo for drag-and-drop presentations."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    destination = ROOT / "data/demo"
    count = 0
    for source in sorted((ROOT / "web/content/lessons").glob("*.json")):
        for lesson in json.loads(source.read_text())["lessons"]:
            image = ROOT / "web/public/figures" / f"{lesson['id']}.png"
            if not image.is_file():
                raise FileNotFoundError(image)
            folder = destination / lesson["level"]
            folder.mkdir(parents=True, exist_ok=True)
            shutil.copy2(image, folder / image.name)
            count += 1
    library = ROOT / "demo/data/circuits.json"
    higher = 0
    if library.is_file():
        folder = destination / "higher-level"
        folder.mkdir(parents=True, exist_ok=True)
        for circuit in json.loads(library.read_text()):
            image = ROOT / "data/image2net/images" / Path(circuit["image"]).name
            if not image.is_file():
                raise FileNotFoundError(image)
            shutil.copy2(image, folder / image.name)
            higher += 1
    (destination / "README.txt").write_text(
        "Drag a PNG image from these folders onto the Upload a circuit page.\n"
        "Easy, medium and hard folders contain the simple circuits.\n"
        "Higher-level contains the existing circuit library images.\n"
        "Images stay local with the project's datasets.\n"
    )
    print(f"Prepared {count} simple and {higher} higher-level images in {destination}")


if __name__ == "__main__":
    main()
