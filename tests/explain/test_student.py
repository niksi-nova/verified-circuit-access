"""Grounding, provider failures, source identity and unconfirmed OCR labels."""

from __future__ import annotations

import copy
import json

import pytest

from vca.explain.build import build_circuit_record, text_layers, validate_record
from vca.explain.labels import match_labels
from vca.explain.student import SECTIONS, explain_record, fact_bank, validate_plan


@pytest.fixture
def record():
    from .test_build import PREDICTION

    return build_circuit_record(
        copy.deepcopy(PREDICTION), {}, "", (100, 100), circuit_id="test"
    )


class Provider:
    name = "test-provider"
    model = "test-model"

    def arrange(self, facts):
        return {
            key: [f["id"] for f in reversed(facts) if f["section"] == key]
            for key in SECTIONS
        }


def test_closed_facts_are_complete_and_preserve_the_extracted_graph(record):
    original = copy.deepcopy(record)
    output = explain_record(record, Provider())
    assert record == original
    assert output["netlist"] == original["netlist"]
    assert output["student_explanation"]["status"] == "accepted"
    assert not validate_record(output)
    before = {f["id"]: f["text"] for f in fact_bank(record)}
    after = {
        f["id"]: f["text"]
        for s in output["student_explanation"]["sections"]
        for f in s["sentences"]
    }
    assert before == after
    assert text_layers(output)["all"] == output["student_explanation"]["text"]


@pytest.mark.parametrize(
    "change", ["drop", "invent", "duplicate", "wrong_section", "prose"]
)
def test_untrusted_provider_plans_are_rejected(record, change):
    facts = fact_bank(record)
    plan = Provider().arrange(facts)
    if change == "drop":
        plan["uncertainties"].pop()
    if change == "invent":
        plan["details"].append("invented")
    if change == "duplicate":
        plan["overview"].append(plan["overview"][0])
    if change == "wrong_section":
        plan["details"].append(plan["overview"].pop())
    if change == "prose":
        plan["overview"] = "The circuit is definitely correct."
    assert not validate_plan(plan, facts)

    class BadProvider(Provider):
        def arrange(self, facts):
            return plan

    output = explain_record(record, BadProvider())
    assert output["student_explanation"]["status"] == "fallback"
    assert output["student_explanation"]["source"] == "templates"
    assert "definitely correct" not in output["student_explanation"]["text"]


def test_timeout_and_missing_credentials_keep_a_grounded_offline_explanation(
    record, monkeypatch
):
    class FailingProvider(Provider):
        def arrange(self, facts):
            raise TimeoutError()

    assert (
        explain_record(record, FailingProvider())["student_explanation"]["status"]
        == "fallback"
    )
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    assert explain_record(record)["student_explanation"]["status"] == "offline"


def test_missing_supply_does_not_claim_a_supply_is_absent(record):
    record["netlist"]["nets"][0]["name"] = "unlabelled"
    text = explain_record(record, use_config=False)["student_explanation"]["text"]
    assert "A supply connection was not identified" in text
    assert "may still be present" in text
    assert "An unflagged part can still contain an error" in text


def test_only_confirmed_labels_enter_student_facts(record):
    record["label_candidates"] = [
        {"component_id": "C1", "label": "R99", "confidence": 0.99}
    ]
    assert (
        "R99"
        not in explain_record(record, use_config=False)["student_explanation"]["text"]
    )
    record["confirmed_labels"] = {"C1": "R99"}
    assert (
        "R99" in explain_record(record, use_config=False)["student_explanation"]["text"]
    )


def test_ocr_suggestions_require_proximity_compatible_type_and_no_ambiguity():
    header = "left\ttop\twidth\theight\tconf\ttext\n"
    part = {
        "id": "C1",
        "category": "pmos",
        "bbox": {"x": 10, "y": 10, "width": 20, "height": 40},
    }
    row = "35\t20\t10\t10\t90\tM5\n"
    result = match_labels(header + row, [part])
    assert result[0]["label"] == "M5" and result[0]["confirmed"] is False
    assert match_labels(header + row + row, [part]) == []
    assert match_labels(header + row.replace("M5", "R5"), [part]) == []


def test_gemini_request_is_structured_and_does_not_put_key_in_url(monkeypatch):
    from io import BytesIO

    from vca.explain.student import GeminiProvider

    def request(req, timeout):
        assert "secret" not in req.full_url
        assert req.get_header("X-goog-api-key") == "secret"
        payload = json.loads(req.data)
        assert payload["generationConfig"]["responseMimeType"] == "application/json"
        assert timeout == 30
        return BytesIO(
            json.dumps(
                {
                    "candidates": [
                        {"finishReason": "STOP", "content": {"parts": [{"text": "{}"}]}}
                    ]
                }
            ).encode()
        )

    monkeypatch.setattr("urllib.request.urlopen", request)
    assert GeminiProvider("secret", "test-model").arrange([]) == {}
