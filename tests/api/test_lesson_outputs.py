import shutil

import pytest
from fastapi.testclient import TestClient

from vca.api.app import app
from vca.outputs.braille import translate
from vca.outputs.lessons import all_lessons, get_lesson, lesson_text


def test_lesson_braille_uses_the_selected_language_and_complete_source():
    if not shutil.which("lou_translate"):
        pytest.skip("Liblouis is not installed")
    client = TestClient(app)
    lesson = get_lesson("easy-01-basic-closed-circuit")
    for lang in ("en", "kn"):
        response = client.get(f"/api/lessons/{lesson['id']}/braille?lang={lang}")
        assert response.status_code == 200
        assert (
            response.content.decode()
            == translate(lesson_text(lesson, lang), "kn.tbl" if lang == "kn" else None)[
                "brf"
            ]
        )
        assert f"{lesson['id']}-{lang}.brf" in response.headers["content-disposition"]
        assert lesson["check"]["a"][lang] in lesson_text(lesson, lang)


def test_all_prepared_lessons_generate_six_dot_braille():
    if not shutil.which("lou_translate"):
        pytest.skip("Liblouis is not installed")
    assert len(all_lessons()) == 20
    for lesson in all_lessons().values():
        for lang in ("en", "kn"):
            result = translate(
                lesson_text(lesson, lang), "kn.tbl" if lang == "kn" else None
            )
            assert result["brf"]
            assert all(
                32 <= ord(char) <= 95 or char in "\r\n\f" for char in result["brf"]
            )


def test_lesson_output_rejects_unknown_ids_and_languages():
    client = TestClient(app)
    assert client.get("/api/lessons/unknown/braille").status_code == 404
    assert (
        client.get(
            "/api/lessons/easy-01-basic-closed-circuit/braille?lang=xx"
        ).status_code
        == 422
    )


def test_all_tactile_bundles_have_braille_dots_and_complete_parts():
    import io
    import xml.etree.ElementTree as ET
    import zipfile

    from vca.outputs.lesson_tactile import tactile_bundle

    if not shutil.which("lou_translate"):
        pytest.skip("Liblouis is not installed")
    for lesson in all_lessons().values():
        for lang in ("en", "kn"):
            for size in ("A4", "Letter"):
                with zipfile.ZipFile(
                    io.BytesIO(tactile_bundle(lesson, lang, size))
                ) as bundle:
                    root = ET.fromstring(bundle.read("01-diagram.svg"))
                    assert root.attrib["width"].endswith("mm")
                    assert {
                        node.attrib["data-part"]
                        for node in root.iter()
                        if "data-part" in node.attrib
                    } == {part["id"] for part in lesson["parts"]}
                    keys = [name for name in bundle.namelist() if "braille-key" in name]
                    assert keys
                    for name in keys:
                        key = ET.fromstring(bundle.read(name))
                        circles = [n for n in key.iter() if n.tag.endswith("circle")]
                        assert circles
                        assert all(n.attrib["r"] == "0.75" for n in circles)
                        assert all(
                            float(n.attrib["cx"]) < 210 and float(n.attrib["cy"]) < 279
                            for n in circles
                        )


def test_tactile_endpoint_downloads_a_zip_and_validates_page_size():
    client = TestClient(app)
    if not shutil.which("lou_translate"):
        pytest.skip("Liblouis is not installed")
    response = client.get(
        "/api/lessons/easy-01-basic-closed-circuit/tactile?lang=kn&page_size=Letter"
    )
    assert response.status_code == 200
    assert response.content.startswith(b"PK")
    assert "kn-Letter-tactile.zip" in response.headers["content-disposition"]
    assert (
        client.get(
            "/api/lessons/easy-01-basic-closed-circuit/tactile?page_size=bad"
        ).status_code
        == 422
    )
