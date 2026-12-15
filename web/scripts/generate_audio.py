#!/usr/bin/env python3
"""Generates the lesson audio manifest described in the Lessons feature:

    web/public/audio/<lessonId>/<stepId>.<lang>.mp3
    web/public/audio/<lessonId>/check-q.<lang>.mp3
    web/public/audio/<lessonId>/check-a.<lang>.mp3

Reads every lesson in web/content/lessons/*.json and, for each step's
English and Kannada text (plus the check question and answer), either:

  - dry-run (default): prints the file it would write and the
    character count of the text that would be sent to the provider.
    Writes nothing, calls no network API, needs no key.
  - --execute: calls a text-to-speech provider chosen by the
    TTS_PROVIDER environment variable, using TTS_API_KEY (read from
    the environment — put it in a git-ignored .env and export it
    yourself; this script does not read .env files directly) and
    writes the mp3 files under web/public/figures/.

This script has not been run with --execute in this session — only
the dry-run path has been exercised. Running it for real requires a
provider to be wired into `synthesize()` below (it currently raises
NotImplementedError) and a real TTS_API_KEY.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LESSONS_DIR = ROOT / "content" / "lessons"
AUDIO_DIR = ROOT / "public" / "audio"

LANGS = ("en", "kn")


def load_lessons() -> list[dict]:
    lessons = []
    for path in sorted(LESSONS_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        lessons.extend(data["lessons"])
    return lessons


def audio_jobs(lessons: list[dict]) -> list[tuple[str, str, str, str]]:
    """Returns (lesson_id, clip_id, lang, text) for every clip the
    manifest in the task description names."""
    jobs: list[tuple[str, str, str, str]] = []
    for lesson in lessons:
        lesson_id = lesson["id"]
        for step in lesson["steps"]:
            for lang in LANGS:
                text = step["text"].get(lang, "").strip()
                if text:
                    jobs.append((lesson_id, step["id"], lang, text))
        for lang in LANGS:
            q = lesson["check"]["q"].get(lang, "").strip()
            if q:
                jobs.append((lesson_id, "check-q", lang, q))
            a = lesson["check"]["a"].get(lang, "").strip()
            if a:
                jobs.append((lesson_id, "check-a", lang, a))
    return jobs


def synthesize(text: str, lang: str, provider: str, api_key: str) -> bytes:
    """Calls the configured text-to-speech provider. Not implemented —
    this script has never made a real network call. Wire a provider
    SDK call in here before using --execute."""
    raise NotImplementedError(
        f"No text-to-speech provider is wired up for TTS_PROVIDER={provider!r}. "
        "This is intentional: --execute has never been run for this project. "
        "Implement a real API call here (using `api_key`) before using it."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Actually call the TTS provider and write mp3 files (default: dry-run only).",
    )
    args = parser.parse_args()

    lessons = load_lessons()
    jobs = audio_jobs(lessons)
    total_chars = sum(len(text) for _, _, _, text in jobs)

    provider = os.environ.get("TTS_PROVIDER", "")
    api_key = os.environ.get("TTS_API_KEY", "")

    if not args.execute:
        print(f"Dry run — would generate {len(jobs)} audio clips ({total_chars} characters total).")
        print(f"Provider: {provider or '(none set — TTS_PROVIDER is empty)'}")
        print()
        for lesson_id, clip_id, lang, text in jobs:
            rel = f"{lesson_id}/{clip_id}.{lang}.mp3"
            print(f"  {rel}  ({len(text)} chars)")
        print()
        print("Nothing was written. Pass --execute to actually generate audio "
              "(requires TTS_PROVIDER and TTS_API_KEY, and a provider implemented "
              "in synthesize()).")
        return 0

    if not provider or not api_key:
        print(
            "TTS_PROVIDER and TTS_API_KEY must both be set in the environment to use "
            "--execute. Put them in a git-ignored .env and export them yourself; "
            "this script does not read .env files.",
            file=sys.stderr,
        )
        return 1

    for lesson_id, clip_id, lang, text in jobs:
        out_dir = AUDIO_DIR / lesson_id
        out_dir.mkdir(parents=True, exist_ok=True)
        out_path = out_dir / f"{clip_id}.{lang}.mp3"
        audio_bytes = synthesize(text, lang, provider, api_key)
        out_path.write_bytes(audio_bytes)
        print(f"wrote {out_path.relative_to(ROOT)}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
