"""FastAPI app for the local analysis engine. 127.0.0.1 only, no external
network calls unless the optional explanation provider is configured.
"""

from __future__ import annotations

import json
import re
import subprocess
import threading
import traceback
from contextlib import asynccontextmanager
from functools import lru_cache
from importlib.metadata import version
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field, field_validator

from vca.api.engine import Engine, EngineStartupError
from vca.api.jobs import JobManager
from vca.api.storage import MAX_UPLOAD_BYTES, RunStore, UploadError, validate_upload
from vca.explain.build import text_layers
from vca.explain.student import VERSION, explain_record
from vca.outputs.braille import braille_output
from vca.outputs.lessons import get_lesson, lesson_text
from vca.outputs.localization import translate_text
from vca.outputs.narration import render_narration, system_voices
from vca.outputs.spice import SpiceRequest, available, simulate

ROOT = Path(__file__).resolve().parents[3]
UPLOADS_DIR = ROOT / "demo" / "uploads"


class AppState:
    engine: Engine | None = None
    engine_state: str = "starting"  # starting | ready | offline
    engine_error: str | None = None
    jobs: JobManager | None = None
    store: RunStore | None = None


state = AppState()


def _load_engine() -> None:
    try:
        state.engine = Engine(ROOT)
        state.store = RunStore(UPLOADS_DIR)
        state.jobs = JobManager(state.engine, state.store)
        state.engine_state = "ready"
    except EngineStartupError as e:
        state.engine_state = "offline"
        state.engine_error = str(e)
    except Exception:
        traceback.print_exc()
        state.engine_state = "offline"
        state.engine_error = "The analysis engine failed to start. See server logs."


@asynccontextmanager
async def lifespan(_app: FastAPI):
    threading.Thread(target=_load_engine, daemon=True).start()
    yield


app = FastAPI(title="verified-circuit-access analysis engine", lifespan=lifespan)


def _require_engine() -> tuple[Engine, JobManager, RunStore]:
    if state.engine_state != "ready" or state.engine is None:
        raise HTTPException(
            status_code=503,
            detail=state.engine_error or "The analysis engine is still starting.",
        )
    return state.engine, state.jobs, state.store  # type: ignore[return-value]


@app.get("/api/health")
def health():
    body = {
        "status": state.engine_state,
        "version": version("verified-circuit-access"),
        "models_loaded": state.engine_state == "ready",
        "engine_ready": state.engine_state == "ready",
    }
    runs = state.store.list_runs() if state.store is not None else []
    body["outputs"] = {
        "braille": any(run.get("braille") for run in runs),
        "tactile": any(run.get("tactile") for run in runs),
        "ngspice_available": available(),
    }
    if state.engine is not None:
        info = state.engine.info()
        body["runs"] = {
            "pipeline_run": info.pipeline_run,
            "verifier_run": info.verifier_run,
            "device": info.device,
            "models": state.engine.model_runs,
        }
    if state.engine_error:
        body["error"] = state.engine_error
    return body


@app.post("/api/lessons/match")
async def match_uploaded_lesson(file: UploadFile = File(...)):
    from vca.outputs.lesson_match import match_lesson

    data = await file.read(MAX_UPLOAD_BYTES + 1)
    try:
        validate_upload(data)
        lesson_id = match_lesson(data)
    except UploadError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    return {"lesson_id": lesson_id}


@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    use_saved: bool = Form(True),
):
    _, jobs, _ = _require_engine()
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    try:
        validated = validate_upload(data)
    except UploadError as e:
        raise HTTPException(status_code=422, detail=str(e)) from None

    job = jobs.submit(
        validated.sha256, validated.extension, use_saved=use_saved, data=data
    )
    return {
        "job_id": job.id,
        "sha256": validated.sha256,
        "status": job.status,
        "from_saved": job.from_saved,
    }


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    _, jobs, _ = _require_engine()
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Unknown job id.")

    body = {
        "id": job.id,
        "sha256": job.sha256,
        "status": job.status,
        "stage": job.stage,
        "elapsed_seconds": job.elapsed_seconds(),
        "from_saved": job.from_saved,
        "warnings": job.warnings,
    }
    if job.status == "error":
        body["error"] = job.error
    if job.status == "done" and job.result is not None:
        body["result"] = _public_result(job.result, job.sha256)
        body["saved_timestamp"] = job.saved_timestamp
    return JSONResponse(body)


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str):
    _, jobs, _ = _require_engine()
    ok = jobs.cancel(job_id)
    return {"cancelled": ok}


@app.get("/api/runs")
def list_runs():
    _, _, store = _require_engine()
    return store.list_runs()


@app.delete("/api/runs/{run_id}")
def delete_run(run_id: str):
    _check_run_id(run_id)
    _, jobs, _ = _require_engine()
    try:
        ok = jobs.delete_run(run_id)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e)) from None
    if not ok:
        raise HTTPException(status_code=404, detail="Unknown run id.")
    return {"deleted": True}


EXAMPLES = {"002", "003", "014", "015", "019", "085", "095"}
LAYERS = {"layer1", "layer2", "layer3", "all"}


def _check_run_id(run_id: str) -> None:
    if not re.fullmatch(r"[a-f0-9]{64}", run_id):
        raise HTTPException(status_code=404, detail="Unknown run id.")


def _saved_run(run_id: str) -> tuple[RunStore, dict]:
    _check_run_id(run_id)
    _, _, store = _require_engine()
    meta = store.load_meta(run_id)
    if not meta:
        raise HTTPException(
            status_code=404, detail="This saved analysis was not found."
        )
    return store, meta


@app.get("/api/examples/{example_id}")
def example_image(example_id: str):
    path = ROOT / "data" / "image2net" / "images" / f"{example_id}.png"
    if example_id not in EXAMPLES or not path.is_file():
        raise HTTPException(status_code=404, detail="This example image was not found.")
    return FileResponse(path, media_type="image/png")


@lru_cache(maxsize=32)
def _upgrade_explanation(serialized: str) -> dict:
    record = explain_record(json.loads(serialized), use_config=False)
    # Never keep an old BRF after changing its source text.
    record.pop("braille", None)
    try:
        record["braille"] = braille_output(text_layers(record)["all"])
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        record["braille"] = None
    return record


def _public_result(record: dict, run_id: str) -> dict:
    # Older saved runs may have a null evaluation and an obsolete image URL.
    if (
        record.get("netlist")
        and record.get("student_explanation", {}).get("version") != VERSION
    ):
        record = _upgrade_explanation(json.dumps(record, sort_keys=True))
    result = dict(record, image_url=f"/api/runs/{run_id}/image")
    result.pop("evaluation", None)
    return result


@app.get("/api/runs/{run_id}")
def get_run(run_id: str):
    store, meta = _saved_run(run_id)
    result = store.load_result(run_id)
    if result is None:
        raise HTTPException(
            status_code=404, detail="This saved analysis was not found."
        )
    return {
        "result": _public_result(result, run_id),
        "from_saved": True,
        "saved_timestamp": meta["timestamp"],
    }


@app.get("/api/runs/{run_id}/image")
def run_image(run_id: str):
    store, meta = _saved_run(run_id)
    return FileResponse(store.input_path(run_id, meta["extension"]))


@app.get("/api/runs/{run_id}/text/{layer}")
def run_text(run_id: str, layer: str):
    store, _ = _saved_run(run_id)
    if layer not in LAYERS:
        raise HTTPException(status_code=404, detail="Unknown text layer.")
    record = store.load_result(run_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Saved analysis not found.")
    return PlainTextResponse(
        text_layers(_public_result(record, run_id))[layer] + "\n",
        headers={
            "Content-Disposition": f'attachment; filename="{run_id[:12]}.{layer}.txt"'
        },
    )


class ExplanationRequest(BaseModel):
    labels: dict[str, str] | None = Field(default=None, max_length=200)

    @field_validator("labels")
    @classmethod
    def valid_labels(cls, labels):
        if labels is None:
            return None
        if any(
            not re.fullmatch(r"[A-Za-z][A-Za-z0-9_+-]{0,23}", label)
            for label in labels.values()
        ):
            raise ValueError("Use short component labels, for example M1 or R2.")
        if len(set(labels.values())) != len(labels):
            raise ValueError("Each component needs a unique label.")
        return labels


@app.post("/api/runs/{run_id}/explanation")
def refresh_explanation(run_id: str, request: ExplanationRequest):
    store, meta = _saved_run(run_id)
    with store.transaction_lock:
        record = store.load_result(run_id)
        if not record or not record.get("netlist"):
            raise HTTPException(
                status_code=422,
                detail="This analysis has no extracted graph. Run the analysis again.",
            )
        if request.labels is not None:
            ids = {c["id"] for c in record["components"]}
            if set(request.labels) - ids:
                raise HTTPException(
                    status_code=422, detail="A label refers to an unknown component."
                )
            record["confirmed_labels"] = request.labels
        record = explain_record(record, use_config=request.labels is None)
        record.pop("braille", None)
        try:
            record["braille"] = braille_output(text_layers(record)["all"])
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
            record["braille"] = None
        store.save_result(
            run_id,
            record,
            text_layers(record),
            meta | {"braille": bool(record.get("braille"))},
        )
    return _public_result(record, run_id)


@app.post("/api/calculate")
def calculate(request: SpiceRequest):
    try:
        return simulate(request)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None


class NarrationRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    voice: str = Field(min_length=1, max_length=100)


@app.get("/api/narration/voices")
def narration_voices():
    return system_voices()


@app.post("/api/narration")
def narration(request: NarrationRequest):
    try:
        audio = render_narration(request.text, request.voice)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    except (OSError, subprocess.SubprocessError):
        raise HTTPException(
            status_code=503, detail="The selected voice could not generate audio."
        ) from None
    return Response(
        audio,
        media_type="audio/wav",
        headers={"Cache-Control": "private, max-age=86400"},
    )


class KannadaTranslationRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=100)

    @field_validator("texts")
    @classmethod
    def bounded_text(cls, texts: list[str]) -> list[str]:
        if any(len(text) > 2000 for text in texts) or sum(map(len, texts)) > 40000:
            raise ValueError("Translation request is too large")
        return texts


@app.post("/api/localization/kannada")
def kannada_translation(payload: KannadaTranslationRequest):
    translations = {}
    unavailable = []
    for text in dict.fromkeys(payload.texts):
        try:
            translations[text] = translate_text(text)
        except (OSError, ValueError, RuntimeError, KeyError):
            translations[text] = text
        if translations[text] == text and re.search(r"[A-Za-z]", text):
            unavailable.append(text)
    return {"translations": translations, "unavailable": unavailable}


class LocalizedBrailleRequest(BaseModel):
    text: str = Field(min_length=1, max_length=100000)


@app.post("/api/localization/kannada/braille")
def kannada_braille(payload: LocalizedBrailleRequest):
    try:
        from vca.outputs.braille import translate

        return translate(payload.text, "kn.tbl")
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        raise HTTPException(
            status_code=503,
            detail="Kannada braille is unavailable on this installation.",
        ) from None


@app.get("/api/lessons/{lesson_id}/braille")
def lesson_braille(lesson_id: str, lang: Literal["en", "kn"] = "en"):
    try:
        lesson = get_lesson(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Unknown lesson.") from None
    try:
        from vca.outputs.braille import translate

        result = translate(
            lesson_text(lesson, lang), "kn.tbl" if lang == "kn" else None
        )
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        raise HTTPException(
            status_code=503, detail="Braille is unavailable on this installation."
        ) from None
    return Response(
        result["brf"],
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{lesson_id}-{lang}.brf"',
        },
    )


@app.get("/api/lessons/{lesson_id}/tactile")
def lesson_tactile(
    lesson_id: str,
    lang: Literal["en", "kn"] = "en",
    page_size: Literal["A4", "Letter"] = "A4",
):
    from vca.outputs.lesson_tactile import tactile_bundle

    try:
        lesson = get_lesson(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Unknown lesson.") from None
    try:
        bundle = tactile_bundle(lesson, lang, page_size)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        raise HTTPException(
            status_code=503, detail="The tactile lesson diagram is unavailable."
        ) from None
    return Response(
        bundle,
        media_type="application/zip",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{lesson_id}-{lang}-{page_size}-tactile.zip"'
            ),
        },
    )


@app.post("/api/lessons/speech/transcribe")
async def lesson_transcription(
    file: UploadFile = File(...), lang: Literal["en", "kn"] = Form("en")
):
    from starlette.concurrency import run_in_threadpool

    from vca.outputs.lesson_speech import transcribe

    audio = await file.read(2 * 1024 * 1024 + 1)
    await file.close()
    mime = (file.content_type or "").split(";")[0]
    if len(audio) > 2 * 1024 * 1024 or not audio:
        raise HTTPException(
            status_code=413, detail="Microphone clip is empty or too large."
        )
    try:
        text = await run_in_threadpool(transcribe, audio, mime, lang)
    except (OSError, ValueError, RuntimeError, KeyError):
        raise HTTPException(
            status_code=503,
            detail=(
                "Speech transcription is unavailable. "
                "Use the lesson controls or type your question."
            ),
        ) from None
    return {"transcript": text}


class DiagramChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=10000)


class DiagramChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    lang: Literal["en", "kn"] = "en"
    history: list[DiagramChatMessage] = Field(default_factory=list, max_length=8)
    current_text: str = Field(default="", max_length=5000)

    @field_validator("question")
    @classmethod
    def question_not_blank(cls, question: str) -> str:
        if not question.strip():
            raise ValueError("Question cannot be blank")
        return question.strip()


@app.post("/api/runs/{run_id}/chat")
def circuit_chat(run_id: str, payload: DiagramChatRequest):
    from vca.outputs.diagram_chat import answer_from_context

    store, meta = _saved_run(run_id)
    record = store.load_result(run_id)
    if record is None:
        raise HTTPException(
            status_code=404, detail="This saved analysis was not found."
        )
    extension = meta.get("extension")
    if extension not in {"png", "jpg"}:
        raise HTTPException(
            status_code=404, detail="The uploaded diagram was not found."
        )
    image = store.input_path(run_id, extension)
    if not image.is_file() or image.stat().st_size > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=404, detail="The uploaded diagram was not found."
        )
    try:
        record = _public_result(record, run_id)
        context = {
            "run_id": run_id,
            "components": record.get("components", []),
            "netlist": record.get("netlist"),
            "explanation": record.get("student_explanation")
            or record.get("explanation"),
            "confirmed_labels": record.get("confirmed_labels", {}),
            "flags": record.get("flags"),
            "verification_note": record.get("verification_note"),
            "current_passage": payload.current_text,
        }
        result = answer_from_context(
            context,
            image.read_bytes(),
            "image/png" if extension == "png" else "image/jpeg",
            [part["id"] for part in record.get("components", [])],
            payload.question,
            payload.lang,
            [message.model_dump() for message in payload.history],
        )
        return dict(result, run_id=run_id)
    except (OSError, ValueError, RuntimeError, KeyError, IndexError, TypeError):
        raise HTTPException(
            status_code=503,
            detail=(
                "The circuit tutor is unavailable. "
                "Please try again or ask your teacher."
            ),
        ) from None


@app.post("/api/lessons/{lesson_id}/chat")
def lesson_chat(lesson_id: str, payload: DiagramChatRequest):
    from vca.outputs.lesson_chat import answer_question

    try:
        get_lesson(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Unknown lesson.") from None
    try:
        return answer_question(
            lesson_id,
            payload.question.strip(),
            payload.lang,
            [message.model_dump() for message in payload.history],
            payload.current_text,
        )
    except (OSError, ValueError, RuntimeError, KeyError, IndexError, TypeError):
        raise HTTPException(
            status_code=503,
            detail=(
                "The lesson tutor is unavailable. Please try again or ask your teacher."
            ),
        ) from None
