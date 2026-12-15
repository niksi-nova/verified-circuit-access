"""Local system-voice WAV generation, independent of browser speech selection."""

from __future__ import annotations

import functools
import io
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path


@functools.lru_cache(maxsize=1)
def system_voices() -> list[dict]:
    if sys.platform != "darwin" or not shutil.which("say"):
        return []
    try:
        result = subprocess.run(
            ["say", "-v", "?"], capture_output=True, text=True, check=True, timeout=5
        )
    except (OSError, subprocess.SubprocessError):
        return []
    voices = []
    seen = set()
    for line in result.stdout.splitlines():
        match = re.match(r"^(.*?)\s+([a-z]{2}_[A-Za-z_]+)\s+#", line)
        if match:
            name, lang = match.groups()
            if name in seen:
                continue
            seen.add(name)
            voices.append(
                {
                    "name": name,
                    "lang": lang.replace("_", "-"),
                    "voiceURI": f"native:{name}",
                    "localService": True,
                    "default": False,
                }
            )
    return voices


@functools.lru_cache(maxsize=24)
def render_narration(text: str, voice: str) -> bytes:
    if voice not in {v["name"] for v in system_voices()}:
        raise ValueError("The selected system voice is not available.")
    with tempfile.TemporaryDirectory(prefix="vca-narration-") as directory:
        output = Path(directory) / "speech.wav"
        subprocess.run(
            [
                "say",
                "-v",
                voice,
                "-f",
                "-",
                "-o",
                str(output),
                "--data-format=LEI16@22050",
            ],
            input=text,
            text=True,
            capture_output=True,
            check=True,
            timeout=20,
        )
        data = output.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE" or len(data) <= 44:
        raise ValueError("The system voice did not produce playable audio.")
    try:
        with wave.open(io.BytesIO(data)) as audio:
            if audio.getnframes() == 0:
                raise ValueError("The system voice produced no spoken audio.")
    except (wave.Error, EOFError):
        raise ValueError("The system voice did not produce playable audio.") from None
    return data
