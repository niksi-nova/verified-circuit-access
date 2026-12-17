import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from vca.api import app as api
from vca.api.storage import RunStore

RUN = "a" * 64


@pytest.fixture
def saved_circuit(tmp_path, monkeypatch):
    store = RunStore(tmp_path)
    monkeypatch.setattr(api.state, "store", store)
    monkeypatch.setattr(api.state, "engine", object())
    monkeypatch.setattr(api.state, "engine_state", "ready")
    record = {
        "id": "uploaded-example",
        "components": [{"id": "C1", "category": "resistor"}],
        "explanation": {"layer1_overview": [{"text": "A resistor, not verified."}]},
        "confirmed_labels": {"C1": "R7"},
        "flags": {"no_supply": True},
        "verification_note": "Connections need teacher review.",
    }
    return store, record, TestClient(api.app)


@pytest.mark.parametrize(
    "extension,format,mime",
    [
        ("png", "PNG", "image/png"),
        ("jpg", "JPEG", "image/jpeg"),
    ],
)
def test_uploaded_tutor_uses_saved_image_record_and_current_passage(
    saved_circuit,
    monkeypatch,
    extension,
    format,
    mime,
):
    store, record, client = saved_circuit
    buffer = io.BytesIO()
    Image.new("RGB", (64, 64), "white").save(buffer, format=format)
    image = buffer.getvalue()
    store.save_input(RUN, extension, image)
    store.save_result(RUN, record, {}, {"extension": extension})

    def answer(context, data, image_mime, parts, question, lang, history):
        assert data == image and image_mime == mime
        assert context["run_id"] == RUN
        assert context["confirmed_labels"] == {"C1": "R7"}
        assert context["flags"] == {"no_supply": True}
        assert "teacher review" in context["verification_note"]
        assert context["explanation"] == record["explanation"]
        assert context["current_passage"] == "Current reading passage"
        assert parts == ["C1"]
        assert question == "Why?" and lang == "kn"
        assert history == [{"role": "user", "text": "Earlier question"}]
        return {"answer": "ಶಿಕ್ಷಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ.", "part_ids": ["C1"]}

    monkeypatch.setattr("vca.outputs.diagram_chat.answer_from_context", answer)
    response = client.post(
        f"/api/runs/{RUN}/chat",
        json={
            "question": "Why?",
            "lang": "kn",
            "current_text": "Current reading passage",
            "history": [{"role": "user", "text": "Earlier question"}],
            "components": [{"id": "fabricated"}],
        },
    )
    assert response.status_code == 200
    assert response.json()["run_id"] == RUN
    assert response.json()["part_ids"] == ["C1"]


def test_uploaded_tutor_validates_run_question_and_missing_image(saved_circuit):
    store, record, client = saved_circuit
    assert (
        client.post("/api/runs/not-a-run/chat", json={"question": "Why?"}).status_code
        == 404
    )
    assert (
        client.post(f"/api/runs/{RUN}/chat", json={"question": "Why?"}).status_code
        == 404
    )
    store.save_result(RUN, record, {}, {"extension": "png"})
    assert (
        client.post(f"/api/runs/{RUN}/chat", json={"question": " "}).status_code == 422
    )
    assert (
        client.post(f"/api/runs/{RUN}/chat", json={"question": "Why?"}).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/runs/{RUN}/chat", json={"question": "Why?", "lang": "xx"}
        ).status_code
        == 422
    )


def test_uploaded_tutor_returns_safe_error_without_key(saved_circuit, monkeypatch):
    store, record, client = saved_circuit
    store.save_input(RUN, "png", b"saved-image")
    store.save_result(RUN, record, {}, {"extension": "png"})
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    response = client.post(f"/api/runs/{RUN}/chat", json={"question": "Why?"})
    assert response.status_code == 503
    assert (
        response.json()["detail"]
        == "The circuit tutor is unavailable. Please try again or ask your teacher."
    )
