import json
import re
from collections import Counter
from pathlib import Path

from fastapi.testclient import TestClient

from vca.api.app import app
from vca.outputs.localization import offline_text, sarvam_text, translate_text


def test_offline_connections_keep_each_terminal_with_its_part(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    text = (
        "The Pos terminal of the upper-left resistor (C5) connects to net 1, "
        "shared with the Gate terminal of the lower-centre N-channel transistor (C3); "
        "the Drain terminal of the lower-right N-channel transistor (C6)."
    )
    result = translate_text(text)
    assert "C3) ಭಾಗದ ಗೇಟ್ ತುದಿ" in result
    assert "C6) ಭಾಗದ ಡ್ರೇನ್ ತುದಿ" in result
    assert Counter(re.findall(r"\bC\d+\b", result)) == Counter(
        re.findall(r"\bC\d+\b", text)
    )
    assert "ಸಂಪರ್ಕ ಜಾಲ 1" in result


def test_offline_uncertainty_is_not_changed_to_confirmation(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    text = (
        "A supply connection was not identified. It may still be present "
        "in the drawing; ask a teacher to check."
    )
    result = translate_text(text)
    assert "ಗುರುತಿಸಲಾಗಿಲ್ಲ" in result
    assert "ಶಿಕ್ಷಕರಿಂದ ಪರಿಶೀಲಿಸಿ" in result


def test_prepared_lessons_have_complete_kannada():
    for path in Path("web/content/lessons").glob("*.json"):

        def check(value):
            if isinstance(value, dict):
                if "en" in value:
                    assert value.get("kn", "").strip()
                for child in value.values():
                    check(child)
            if isinstance(value, list):
                for child in value:
                    check(child)

        check(json.loads(path.read_text()))


def test_translation_api_is_bounded_and_offline_by_default(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    with TestClient(app) as client:
        response = client.post(
            "/api/localization/kannada", json={"texts": ["Home", "Now speaking"]}
        )
        assert response.status_code == 200
        assert response.json()["translations"]["Home"] == "ಮುಖಪುಟ"
        assert not response.json()["unavailable"]
        assert (
            client.post(
                "/api/localization/kannada", json={"texts": ["x" * 2001]}
            ).status_code
            == 422
        )


def test_sarvam_preserves_component_ids_and_values(monkeypatch):
    sarvam_text.cache_clear()
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")

    class Reply:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return json.dumps(
                {"translated_text": "VCAKEEP0TOKEN ಪ್ರತಿರೋಧ VCAKEEP1TOKEN ಓಂ."}
            ).encode()

    def request(req, timeout):
        assert req.full_url == "https://api.sarvam.ai/translate"
        payload = json.loads(req.data)
        assert payload["target_language_code"] == "kn-IN"
        assert "C5" not in payload["input"]
        return Reply()

    monkeypatch.setattr("urllib.request.urlopen", request)
    assert (
        sarvam_text("C5 resistance 10 ohms.", "sarvam-translate:v1")
        == "C5 ಪ್ರತಿರೋಧ 10 ಓಂ."
    )
    sarvam_text.cache_clear()


def test_unknown_text_is_kept_when_offline(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    assert offline_text("Unfamiliar terminology xyz") == "Unfamiliar terminology xyz"


def test_kannada_braille_ignores_print_joiners_without_truncating():
    import shutil

    import pytest

    from vca.outputs.braille import translate

    if not shutil.which("lou_translate"):
        pytest.skip("Liblouis not installed")
    source = "ಟ್ರಾನ್ಸಿಸ್ಟರ್\u200cಗಳು C1\n\nಪರಿಪಥದಲ್ಲಿ 6 ಭಾಗಗಳಿವೆ."
    output = translate(source, "kn.tbl")
    plain = translate(source.replace("\u200c", ""), "kn.tbl")
    assert output == plain
    assert len(output["brf"]) > 30
