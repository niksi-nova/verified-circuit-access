"""Gemini questions grounded in one prepared lesson and its original diagram."""

from __future__ import annotations

from vca.outputs.diagram_chat import answer_from_context
from vca.outputs.lessons import ROOT, get_lesson, lesson_text


def answer_question(
    lesson_id: str,
    question: str,
    lang: str,
    history: list[dict],
    current_text: str = "",
) -> dict:
    lesson = get_lesson(lesson_id)
    image_path = ROOT / "web/public/figures" / f"{lesson_id}.png"
    if not image_path.is_file() or image_path.stat().st_size > 10 * 1024 * 1024:
        raise ValueError("Lesson diagram is unavailable")
    parts = [part["id"] for part in lesson["parts"]]
    context = {
        "lesson_id": lesson_id,
        "lesson": lesson_text(lesson, lang),
        "parts": lesson["parts"],
        "values": lesson.get("values", {}),
        "drawing_review_notes": lesson.get("figure_issues", []),
        "current_passage": current_text,
    }
    result = answer_from_context(
        context, image_path.read_bytes(), "image/png", parts, question, lang, history
    )
    return dict(result, lesson_id=lesson_id)
