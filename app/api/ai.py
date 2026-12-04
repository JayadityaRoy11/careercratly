from typing import Any

from fastapi import APIRouter, File, UploadFile, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.exceptions import AppError
from app.services import ai_coach
from app.services.gemini import GeminiUnavailable, gemini_enabled
from app.services.jd_analyzer import EmptyJobDescriptionError, analyze_resume_against_jd
from app.services.resume_parser import ResumeParseError, parse_resume
from app.services.resume_upload import ResumeTooLargeError, read_upload_limited, sanitize_filename

router = APIRouter(tags=["ai"])

MAX_TEXT = 30_000


class JDAnalyzeRequest(BaseModel):
    resume_text: str = Field(min_length=50, max_length=MAX_TEXT)
    jd_text: str = Field(min_length=20, max_length=MAX_TEXT)
    pages: int | None = None
    job_title: str | None = Field(default=None, max_length=120)


class HistoryItem(BaseModel):
    created_at: str = ""
    target: str = ""
    score: int | None = None
    missing: list[str] = Field(default_factory=list)


class TailorRequest(BaseModel):
    resume_text: str = Field(min_length=50, max_length=MAX_TEXT)
    jd_text: str | None = Field(default=None, max_length=MAX_TEXT)
    target: str = Field(max_length=200)
    analysis: dict[str, Any] = Field(default_factory=dict)
    history: list[HistoryItem] = Field(default_factory=list)


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|model)$")
    text: str = Field(max_length=6000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
    resume_text: str | None = Field(default=None, max_length=MAX_TEXT)
    jd_text: str | None = Field(default=None, max_length=MAX_TEXT)
    analysis_summary: dict[str, Any] | None = None
    history: list[HistoryItem] = Field(default_factory=list)


class JDQuestionsRequest(BaseModel):
    jd_text: str = Field(min_length=50, max_length=MAX_TEXT)
    resume_text: str | None = Field(default=None, max_length=MAX_TEXT)
    count: int = Field(default=8, ge=3, le=15)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")


class AIEvaluateRequest(BaseModel):
    question: str = Field(min_length=5, max_length=2000)
    answer: str = Field(min_length=1, max_length=8000)
    jd_text: str | None = Field(default=None, max_length=MAX_TEXT)
    answer_points: list[str] = Field(default_factory=list)


def _ai_error(exc: GeminiUnavailable) -> AppError:
    return AppError(str(exc), code="ai_unavailable", status_code=status.HTTP_503_SERVICE_UNAVAILABLE)


@router.get("/ai/status", summary="Is the Gemini coach configured?")
async def ai_status() -> dict[str, Any]:
    return {"enabled": gemini_enabled(), "model": settings.gemini_model if gemini_enabled() else None}


@router.post("/jd/parse-file", summary="Extract text from a job-description PDF/DOCX")
async def parse_jd_file(file: UploadFile = File(...)) -> dict[str, Any]:
    try:
        data = await read_upload_limited(file, settings.max_resume_size_bytes)
    except ResumeTooLargeError:
        raise AppError("File exceeds the 5MB limit", code="payload_too_large", status_code=413) from None
    finally:
        await file.close()
    try:
        parsed = parse_resume(data, sanitize_filename(file.filename))
    except ResumeParseError as exc:
        raise AppError(str(exc), code=exc.code, status_code=422) from None
    return {"filename": parsed["filename"], "text": parsed["text"], "pages": parsed["pages"]}


@router.post("/resume/analyze-jd", summary="Explainable resume vs job-description match")
async def analyze_jd(payload: JDAnalyzeRequest) -> dict[str, Any]:
    try:
        return analyze_resume_against_jd(
            resume_text=payload.resume_text, jd_text=payload.jd_text, pages=payload.pages, job_title=payload.job_title
        )
    except EmptyJobDescriptionError as exc:
        raise AppError(str(exc), code="bad_jd", status_code=422) from None


@router.post("/ai/tailor", summary="Gemini resume tailoring suggestions")
async def ai_tailor(payload: TailorRequest) -> dict[str, Any]:
    try:
        return await ai_coach.tailor_resume(
            resume_text=payload.resume_text,
            jd_text=payload.jd_text,
            target=payload.target,
            analysis=payload.analysis,
            history=[h.model_dump() for h in payload.history],
        )
    except GeminiUnavailable as exc:
        raise _ai_error(exc) from None


@router.post("/ai/chat", summary="Chat with the CareerCratly coach (Gemini)")
async def ai_chat(payload: ChatRequest) -> dict[str, Any]:
    try:
        reply = await ai_coach.coach_chat(
            messages=[m.model_dump() for m in payload.messages],
            resume_text=payload.resume_text,
            jd_text=payload.jd_text,
            analysis_summary=payload.analysis_summary,
            history=[h.model_dump() for h in payload.history],
        )
    except GeminiUnavailable as exc:
        raise _ai_error(exc) from None
    return {"reply": reply}


@router.post("/interview/jd-questions", summary="Interview questions generated from a JD")
async def jd_questions(payload: JDQuestionsRequest) -> dict[str, Any]:
    try:
        questions = await ai_coach.jd_interview_questions(
            jd_text=payload.jd_text, resume_text=payload.resume_text, count=payload.count, difficulty=payload.difficulty
        )
    except GeminiUnavailable as exc:
        raise _ai_error(exc) from None
    if not questions:
        raise AppError("Could not generate questions from this JD. Please retry.", code="ai_empty", status_code=502)
    return {"questions": questions}


@router.post("/interview/ai-evaluate", summary="Gemini evaluation of an interview answer")
async def ai_evaluate(payload: AIEvaluateRequest) -> dict[str, Any]:
    try:
        return await ai_coach.evaluate_answer_ai(
            question=payload.question, answer=payload.answer, jd_text=payload.jd_text, answer_points=payload.answer_points
        )
    except GeminiUnavailable as exc:
        raise _ai_error(exc) from None
