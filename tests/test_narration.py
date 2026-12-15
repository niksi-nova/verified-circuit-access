"""Voice selection must control generated audio, not just a displayed name."""

from __future__ import annotations

import io
import wave
from pathlib import Path
from types import SimpleNamespace

import pytest

from vca.outputs import narration


@pytest.fixture(autouse=True)
def clear_cache():
    narration.system_voices.cache_clear()
    narration.render_narration.cache_clear()
    yield
    narration.system_voices.cache_clear()
    narration.render_narration.cache_clear()


def wav_bytes(frames=b"\x01\x00" * 100):
    stream = io.BytesIO()
    with wave.open(stream, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(22050)
        output.writeframes(frames)
    return stream.getvalue()


def test_system_voice_inventory_is_explicit_and_local(monkeypatch):
    monkeypatch.setattr(narration.sys, "platform", "darwin")
    monkeypatch.setattr(narration.shutil, "which", lambda _: "/usr/bin/say")
    monkeypatch.setattr(
        narration.subprocess,
        "run",
        lambda *a, **k: SimpleNamespace(
            stdout="Samantha    en_US    # Hello\nRishi   en_IN    # Hello\n"
        ),
    )
    voices = narration.system_voices()
    assert [v["voiceURI"] for v in voices] == ["native:Samantha", "native:Rishi"]
    assert voices[0]["lang"] == "en-US"


def test_selected_voice_and_text_are_passed_as_arguments_and_stdin(monkeypatch):
    monkeypatch.setattr(narration, "system_voices", lambda: [{"name": "Samantha"}])

    def generate(args, **kwargs):
        assert args[:3] == ["say", "-v", "Samantha"]
        assert kwargs["input"] == "The resistor connects to ground."
        assert kwargs["timeout"] == 20
        Path(args[args.index("-o") + 1]).write_bytes(wav_bytes())

    monkeypatch.setattr(narration.subprocess, "run", generate)
    data = narration.render_narration("The resistor connects to ground.", "Samantha")
    with wave.open(io.BytesIO(data)) as audio:
        assert audio.getnframes() == 100


def test_unknown_voice_and_silent_audio_are_rejected(monkeypatch):
    monkeypatch.setattr(narration, "system_voices", lambda: [{"name": "Samantha"}])
    with pytest.raises(ValueError):
        narration.render_narration("Hello", "Unknown")

    def generate(args, **kwargs):
        Path(args[args.index("-o") + 1]).write_bytes(wav_bytes(b"") + b"\0" * 100)

    monkeypatch.setattr(narration.subprocess, "run", generate)
    with pytest.raises(ValueError, match="no spoken audio"):
        narration.render_narration("Hello", "Samantha")


def test_audio_api_returns_a_playable_wav_and_rejects_invalid_requests(monkeypatch):
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from vca.api import app

    monkeypatch.setattr(app, "render_narration", lambda text, voice: wav_bytes())
    client = TestClient(app.app)
    response = client.post(
        "/api/narration", json={"text": "Hello", "voice": "Samantha"}
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"
    assert response.content[:4] == b"RIFF"
    assert (
        client.post(
            "/api/narration", json={"text": "", "voice": "Samantha"}
        ).status_code
        == 422
    )
