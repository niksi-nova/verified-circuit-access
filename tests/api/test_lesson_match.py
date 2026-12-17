import io

from fastapi.testclient import TestClient
from PIL import Image, PngImagePlugin

from vca.api import app as api
from vca.outputs.lesson_match import figure_index, match_lesson
from vca.outputs.lessons import ROOT, all_lessons


def test_all_twenty_figures_match_their_own_reader():
    assert len(all_lessons()) == len(figure_index()) == 20
    for lesson_id in all_lessons():
        image = ROOT / "web/public/figures" / f"{lesson_id}.png"
        assert match_lesson(image.read_bytes()) == lesson_id


def test_match_uses_pixels_not_filename_or_png_metadata():
    lesson_id = "easy-03-two-resistors-series"
    image = ROOT / "web/public/figures" / f"{lesson_id}.png"
    metadata = PngImagePlugin.PngInfo()
    metadata.add_text("Description", "A renamed circuit picture")
    output = io.BytesIO()
    with Image.open(image) as source:
        source.convert("RGB").save(output, format="PNG", pnginfo=metadata)
    assert output.getvalue() != image.read_bytes()
    assert match_lesson(output.getvalue()) == lesson_id


def test_unknown_image_continues_to_normal_analysis():
    output = io.BytesIO()
    Image.new("RGB", (64, 64), "white").save(output, format="PNG")
    assert match_lesson(output.getvalue()) is None


def test_matching_does_not_require_loaded_models_and_rejects_bad_uploads(monkeypatch):
    monkeypatch.setattr(api.state, "engine_state", "offline")
    monkeypatch.setattr(api.state, "engine", None)
    client = TestClient(api.app)
    lesson_id = "easy-03-two-resistors-series"
    image = ROOT / "web/public/figures" / f"{lesson_id}.png"
    response = client.post(
        "/api/lessons/match",
        files={"file": ("renamed.png", image.read_bytes(), "image/png")},
    )
    assert response.status_code == 200
    assert response.json() == {"lesson_id": lesson_id}
    assert (
        client.post(
            "/api/lessons/match",
            files={"file": ("fake.png", b"not an image", "image/png")},
        ).status_code
        == 422
    )
