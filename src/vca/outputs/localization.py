"""Offline Kannada catalog, with optional bounded Sarvam translation of unknown text."""

from __future__ import annotations

import json
import os
import re
import urllib.request
from functools import lru_cache
from pathlib import Path

CATALOG_PATH = (
    Path(__file__).resolve().parents[3] / "web/lib/i18n/messages/catalog.kn.json"
)


@lru_cache(maxsize=1)
def catalog() -> dict[str, str]:
    return json.loads(CATALOG_PATH.read_text())


@lru_cache(maxsize=1)
def templates():
    result = []
    for source, target in sorted(catalog().items(), key=lambda item: -len(item[0])):
        if not re.search(r"\{\d+\}", source):
            continue
        slots = re.findall(r"\{(\d+)\}", source)
        pattern = re.sub(r"\\\{\d+\\\}", "(.+?)", re.escape(source))
        result.append((re.compile("^" + pattern + "$"), target, slots))
    return result


def offline_text(text: str, depth: int = 0) -> str:
    source = re.sub(r"\s+", " ", text).strip()
    if source in catalog():
        return catalog()[source]
    if depth >= 12 or not re.search(r"[A-Za-z]", source):
        return source
    if depth > 0:
        for separator in ("; ", ", "):
            if separator in source:
                return separator.join(
                    offline_text(part, depth + 1) for part in source.split(separator)
                )
    for pattern, target, slots in templates():
        match = pattern.fullmatch(source)
        if match:
            return re.sub(
                r"\{(\d+)\}",
                lambda m: offline_text(match[slots.index(m[1]) + 1], depth + 1),
                target,
            )
    # Lists of independently sourced names/reasons retain their separators.
    for separator in ("; ", ", "):
        if separator in source:
            return separator.join(
                offline_text(part, depth + 1) for part in source.split(separator)
            )
    # Translate structured part names without touching drawing labels or IDs.
    fragments = {
        key: value
        for key, value in catalog().items()
        if "{" not in key and not re.search(r"[.!?:;]", key)
    }
    pattern = "|".join(
        re.escape(key) for key in sorted(fragments, key=len, reverse=True)
    )
    return re.sub(
        r"(?<![A-Za-z])(?:" + pattern + r")(?![A-Za-z])",
        lambda m: fragments[m[0]],
        source,
    )


_TECHNICAL = re.compile(r"\b(?:[A-Z][A-Za-z_]*\d+|\d+(?:\.\d+)?)\b")


@lru_cache(maxsize=2048)
def sarvam_text(text: str, model: str) -> str:
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if not key:
        raise RuntimeError("Sarvam is not configured")
    if len(text) > 2000:
        raise ValueError("Translation input exceeds 2000 characters")
    protected: list[str] = []

    def protect(match):
        protected.append(match[0])
        return f"VCAKEEP{len(protected) - 1}TOKEN"

    masked = _TECHNICAL.sub(protect, text)
    request = urllib.request.Request(
        "https://api.sarvam.ai/translate",
        data=json.dumps(
            {
                "input": masked,
                "source_language_code": "en-IN",
                "target_language_code": "kn-IN",
                "model": model,
                "numerals_format": "international",
            }
        ).encode(),
        headers={"Content-Type": "application/json", "api-subscription-key": key},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        target = json.load(response).get("translated_text", "")
    if not isinstance(target, str) or not re.search(r"[\u0c80-\u0cff]", target):
        raise ValueError("Missing Kannada translation")
    for i, value in enumerate(protected):
        token = f"VCAKEEP{i}TOKEN"
        if target.count(token) != 1:
            raise ValueError("Translation changed a technical identifier")
        target = target.replace(token, value)
    return target


def translate_text(text: str) -> str:
    offline = offline_text(text)
    # Known templates are always local; unknown free prose may use Sarvam if configured.
    known = re.sub(r"\s+", " ", text).strip() in catalog()
    residual = re.sub(
        r"\b(?:In[NP]?|Out[NP]?|[A-Z][A-Za-z_]*\d+|[A-Z]{2,})\b", "", offline
    )
    if known or not re.search(r"[A-Za-z]{2,}", residual):
        return offline
    if os.environ.get("SARVAM_API_KEY", "").strip():
        return sarvam_text(
            text, os.environ.get("SARVAM_TRANSLATE_MODEL", "sarvam-translate:v1")
        )
    return offline
