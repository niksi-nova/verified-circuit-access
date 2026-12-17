"""Bounded Sarvam transcription for microphone clips; no recording is stored."""

from __future__ import annotations

import json
import os
import urllib.request
import uuid

MIME_TYPES = {"audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/x-wav"}


def transcribe(audio: bytes, mime: str, lang: str) -> str:
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if not key:
        raise RuntimeError("Sarvam speech is not configured")
    if not audio or len(audio) > 2 * 1024 * 1024 or mime not in MIME_TYPES:
        raise ValueError("Unsupported microphone clip")
    boundary = "lesson-" + uuid.uuid4().hex
    fields = {
        "model": os.environ.get("SARVAM_STT_MODEL", "saaras:v4"),
        "language_code": "kn-IN" if lang == "kn" else "en-IN",
        "mode": "transcribe",
    }
    body = b""
    for name, value in fields.items():
        body += (
            f"--{boundary}\r\nContent-Disposition: form-data; "
            f'name="{name}"\r\n\r\n{value}\r\n'
        ).encode()
    extension = {
        "audio/mp4": "mp4",
        "audio/ogg": "ogg",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
    }.get(mime, "webm")
    body += (
        (
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; '
            f'filename="clip.{extension}"\r\n'
            f"Content-Type: {mime}\r\n\r\n"
        ).encode()
        + audio
        + f"\r\n--{boundary}--\r\n".encode()
    )
    request = urllib.request.Request(
        "https://api.sarvam.ai/speech-to-text",
        data=body,
        headers={
            "api-subscription-key": key,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        result = json.load(response)
    text = result.get("transcript", "")
    if not isinstance(text, str) or len(text) > 5000:
        raise ValueError("Invalid speech transcription")
    return text.strip()
