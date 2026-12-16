import json

import pytest
from fastapi.testclient import TestClient

from vca.api.app import app
from vca.outputs.lesson_chat import answer_question


def mock_provider(
    monkeypatch,
    answer="The resistors share one path, so their resistances add.",
    references=None,
):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_MODEL", "test-model")
    calls = []

    class Reply:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return json.dumps(
                {
                    "candidates": [
                        {
                            "finishReason": "STOP",
                            "content": {
                                "parts": [
                                    {
                                        "text": json.dumps(
                                            {
                                                "answer": answer,
                                                "part_ids": references
                                                if references is not None
                                                else ["r1", "r2"],
                                            }
                                        )
                                    }
                                ]
                            },
                        }
                    ]
                }
            ).encode()

    def respond(request, timeout):
        calls.append(json.loads(request.data))
        assert "test-key" not in request.full_url
        return Reply()

    monkeypatch.setattr("urllib.request.urlopen", respond)
    return calls


def test_tutor_receives_exact_lesson_text_image_and_question(monkeypatch):
    calls = mock_provider(monkeypatch)
    result = answer_question(
        "easy-03-two-resistors-series",
        "Why do the resistances add?",
        "en",
        [],
        "Two resistors in series",
    )
    assert result["lesson_id"] == "easy-03-two-resistors-series"
    assert result["part_ids"] == ["r1", "r2"]
    source = calls[0]["systemInstruction"]["parts"][0]["text"]
    assert "4 ohms" in source and "8 ohms" in source
    assert "Two resistors in series" in source
    question = calls[0]["contents"][-1]["parts"]
    assert question[0]["inlineData"]["mimeType"] == "image/png"
    assert question[0]["inlineData"]["data"]
    assert question[1]["text"] == "Why do the resistances add?"


def test_tutor_rejects_parts_outside_the_current_lesson(monkeypatch):
    mock_provider(monkeypatch, references=["unknown"])
    with pytest.raises(ValueError, match="unknown part"):
        answer_question("easy-03-two-resistors-series", "Explain", "en", [])


def test_kannada_tutor_requires_kannada_and_preserves_context(monkeypatch):
    calls = mock_provider(monkeypatch, answer="ಎರಡೂ ಪ್ರತಿರೋಧಕಗಳು ಒಂದೇ ಮಾರ್ಗದಲ್ಲಿವೆ.")
    result = answer_question("easy-03-two-resistors-series", "ಏಕೆ?", "kn", [])
    assert "ಒಂದೇ ಮಾರ್ಗ" in result["answer"]
    assert (
        "Answer entirely in Kannada"
        in calls[0]["systemInstruction"]["parts"][0]["text"]
    )


def test_tutor_endpoint_validates_input_and_handles_unavailable_key(monkeypatch):
    client = TestClient(app)
    assert (
        client.post("/api/lessons/unknown/chat", json={"question": "Why?"}).status_code
        == 404
    )
    assert (
        client.post(
            "/api/lessons/easy-03-two-resistors-series/chat", json={"question": " "}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/lessons/easy-03-two-resistors-series/chat",
            json={"question": "x" * 2001},
        ).status_code
        == 422
    )
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    response = client.post(
        "/api/lessons/easy-03-two-resistors-series/chat", json={"question": "Why?"}
    )
    assert response.status_code == 503
    assert "ask your teacher" in response.json()["detail"]
