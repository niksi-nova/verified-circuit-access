import json

from fastapi.testclient import TestClient

from vca.api.app import app
from vca.outputs.lesson_speech import transcribe


def test_transcription_uses_sarvam_and_returns_original_language(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")

    class Reply:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return json.dumps({"transcript": "ಮುಂದುವರಿಸಿ"}).encode()

    def respond(request, timeout):
        assert request.full_url == "https://api.sarvam.ai/speech-to-text"
        assert b"kn-IN" in request.data
        assert b"transcribe" in request.data
        assert b"example-audio" in request.data
        return Reply()

    monkeypatch.setattr("urllib.request.urlopen", respond)
    assert transcribe(b"example-audio", "audio/webm", "kn") == "ಮುಂದುವರಿಸಿ"


def test_audio_endpoint_rejects_empty_or_oversized_recordings():
    client = TestClient(app)
    assert (
        client.post(
            "/api/lessons/speech/transcribe",
            files={"file": ("empty.webm", b"", "audio/webm")},
        ).status_code
        == 413
    )
    response = client.post(
        "/api/lessons/speech/transcribe",
        files={"file": ("big.webm", b"x" * (2 * 1024 * 1024 + 1), "audio/webm")},
    )
    assert response.status_code == 413


def test_speech_endpoint_returns_a_safe_error_without_a_key(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    response = TestClient(app).post(
        "/api/lessons/speech/transcribe",
        files={"file": ("clip.webm", b"audio", "audio/webm")},
    )
    assert response.status_code == 503
    assert "type your question" in response.json()["detail"]
