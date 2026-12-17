"""Exact image matching for the existing circuit readers."""

from __future__ import annotations

import hashlib
import io
from functools import lru_cache

from PIL import Image

from vca.outputs.lessons import ROOT, all_lessons


def image_signature(data: bytes) -> str:
    with Image.open(io.BytesIO(data)) as image:
        pixels = image.convert("RGB")
        digest = hashlib.sha256(f"{pixels.width}x{pixels.height}:".encode())
        digest.update(pixels.tobytes())
        return digest.hexdigest()


@lru_cache(maxsize=1)
def figure_index() -> dict[str, str]:
    index = {}
    for lesson_id in all_lessons():
        figure = ROOT / "web/public/figures" / f"{lesson_id}.png"
        if figure.is_file():
            index[image_signature(figure.read_bytes())] = lesson_id
    return index


def match_lesson(data: bytes) -> str | None:
    return figure_index().get(image_signature(data))
