"""Downloadable outputs for the prepared lessons, independent of model inference."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
LESSONS_DIR = ROOT / "web/content/lessons"


@lru_cache(maxsize=1)
def all_lessons() -> dict[str, dict]:
    return {
        lesson["id"]: lesson
        for path in sorted(LESSONS_DIR.glob("*.json"))
        for lesson in json.loads(path.read_text())["lessons"]
    }


def get_lesson(lesson_id: str) -> dict:
    try:
        return all_lessons()[lesson_id]
    except KeyError:
        raise ValueError("Unknown lesson") from None


def lesson_text(lesson: dict, lang: str) -> str:
    def localized(value):
        return value.get(lang) or value["en"]

    headings = {
        "en": ["Prepared lesson", "Parts", "Check yourself", "Answer"],
        "kn": ["ಸಿದ್ಧಪಡಿಸಿದ ಪಾಠ", "ಭಾಗಗಳು", "ನಿಮ್ಮ ತಿಳುವಳಿಕೆ ಪರೀಕ್ಷಿಸಿ", "ಉತ್ತರ"],
    }[lang]
    return "\n\n".join(
        [
            localized(lesson["title"]),
            headings[0],
            headings[1]
            + ": "
            + ", ".join(localized(part["name"]) for part in lesson["parts"]),
            *(localized(step["text"]) for step in lesson["steps"]),
            headings[2] + "\n" + localized(lesson["check"]["q"]),
            headings[3] + "\n" + localized(lesson["check"]["a"]),
        ]
    )
