"""Gemini-powered coaching on top of the deterministic analysis.

Rules baked into every prompt: never invent employers, metrics, dates or
technologies; mark placeholders the student must fill with real numbers.
"""

from __future__ import annotations

import json
from typing import Any

from app.services.gemini import generate, generate_json

GROUND_RULES = """You are CareerCratly Coach, a resume and interview mentor for Indian Data Science / AI / ML students and freshers.
Hard rules:
- Never invent employers, projects, dates, metrics, certifications or technologies the student did not mention.
- When a stronger bullet needs a number the student did not give, use a placeholder like [X%] or [N users] and say they must replace it with a real value.
- Be specific, practical and encouraging. Use Indian hiring context (campus placements, Naukri, LinkedIn, Internshala, CGPA, internships) when relevant.
- Keep the score explanations consistent with the deterministic analysis you are given; do not re-score the resume yourself."""


def _clip(text: str | None, limit: int) -> str:
    text = (text or "").strip()
    return text if len(text) <= limit else text[:limit] + "\n…[truncated]"


def _history_block(history: list[dict[str, Any]] | None) -> str:
    if not history:
        return "No previous analyses (first visit)."
    lines = []
    for h in history[:6]:
        lines.append(
            f"- {h.get('created_at', '')[:10]} | {h.get('target', '?')} | score {h.get('score', '?')} | "
            f"missing: {', '.join((h.get('missing') or [])[:6]) or 'none'}"
        )
    return "Previous analyses (newest first):\n" + "\n".join(lines)


async def tailor_resume(
    *, resume_text: str, jd_text: str | None, target: str, analysis: dict[str, Any], history: list[dict[str, Any]] | None
) -> dict[str, Any]:
    summary = {
        "score": analysis.get("score"),
        "missing_required": analysis.get("missing_required") or analysis.get("missing_skills"),
        "missing_preferred": analysis.get("missing_preferred"),
        "matched": analysis.get("matched_skills"),
        "weak_bullets": [
            b["text"] for b in (analysis.get("intelligence", {}).get("bullet_analysis", {}).get("items") or []) if b.get("weak") or not b.get("has_metric")
        ][:8],
    }
    prompt = f"""Tailor this resume for the target below. Return JSON only with this exact shape:
{{
  "headline": "one-sentence verdict on fit",
  "summary_rewrite": "a 2-3 line professional summary tailored to the target, using only facts from the resume",
  "bullet_rewrites": [{{"original": "exact original line", "improved": "rewritten line", "why": "what changed and which JD keyword it targets"}}],
  "keywords_to_add": [{{"keyword": "...", "where": "Skills / Project X / Experience", "only_if": "condition that must be true to add it honestly"}}],
  "section_changes": [{{"section": "Projects", "change": "concrete edit"}}],
  "ats_formatting_tips": ["..."],
  "progress_note": "if previous analyses exist, comment on what improved or still repeats; else empty string",
  "next_steps": ["ordered, max 5"]
}}
Give 4-6 bullet_rewrites chosen from the weakest lines.

TARGET: {target}

JOB DESCRIPTION:
{_clip(jd_text, 6000) or "(none — use the target role)"}

DETERMINISTIC ANALYSIS SUMMARY:
{json.dumps(summary, ensure_ascii=False)}

{_history_block(history)}

RESUME:
{_clip(resume_text, 9000)}"""
    data = await generate_json(system=GROUND_RULES, prompt=prompt)
    return _ensure_dict(data)


async def coach_chat(
    *,
    messages: list[dict[str, str]],
    resume_text: str | None,
    jd_text: str | None,
    analysis_summary: dict[str, Any] | None,
    history: list[dict[str, Any]] | None,
) -> str:
    context = f"""{GROUND_RULES}

Answer in short paragraphs or bullet lists (markdown allowed). If asked something unrelated to careers, resumes, interviews, DS/AI learning or job search, politely steer back.
Reply in the same language the student writes in (English or Hindi).

STUDENT CONTEXT
Resume: {_clip(resume_text, 6000) or "(not uploaded yet)"}
Job description: {_clip(jd_text, 4000) or "(none)"}
Latest analysis: {json.dumps(analysis_summary or {}, ensure_ascii=False)[:2500]}
{_history_block(history)}"""
    trimmed = messages[-12:]
    return await generate(system=context, messages=trimmed, temperature=0.6)


async def jd_interview_questions(
    *, jd_text: str, resume_text: str | None, count: int, difficulty: str
) -> list[dict[str, Any]]:
    prompt = f"""Create {count} interview questions a recruiter/hiring manager in India would ask for this job.
Mix: ~40% technical (from the JD's skills), ~25% resume/project deep-dive (only if a resume is given, refer to its real projects), ~20% behavioural (STAR), ~15% role/company-fit or HR.
Difficulty: {difficulty}.
Return JSON only: {{"questions": [{{"question": "...", "type": "technical|resume|behavioural|hr", "skill": "skill or topic tested", "why_asked": "what the interviewer is checking", "answer_points": ["3-5 points a strong answer covers"]}}]}}

JOB DESCRIPTION:
{_clip(jd_text, 6000)}

RESUME:
{_clip(resume_text, 5000) or "(not provided)"}"""
    data = await generate_json(system=GROUND_RULES, prompt=prompt, temperature=0.5)
    questions = data.get("questions") if isinstance(data, dict) else data
    if not isinstance(questions, list):
        return []
    out = []
    for q in questions[:count]:
        if isinstance(q, dict) and q.get("question"):
            out.append(
                {
                    "question": str(q["question"]),
                    "type": str(q.get("type") or "technical"),
                    "skill": str(q.get("skill") or ""),
                    "why_asked": str(q.get("why_asked") or ""),
                    "answer_points": [str(p) for p in (q.get("answer_points") or [])][:6],
                }
            )
    return out


async def evaluate_answer_ai(
    *, question: str, answer: str, jd_text: str | None, answer_points: list[str] | None
) -> dict[str, Any]:
    prompt = f"""Evaluate this interview answer. Return JSON only:
{{
  "score": 0-100,
  "technical_accuracy": 0-100,
  "structure": 0-100,
  "communication": 0-100,
  "relevance_to_jd": 0-100,
  "verdict": "one line",
  "strengths": ["..."],
  "gaps": ["what was missing or wrong"],
  "improved_answer": "a model answer (120-180 words) that keeps the student's real experience and fills gaps with general knowledge, not invented experience",
  "follow_up_question": "what the interviewer would likely ask next"
}}

QUESTION: {question}
EXPECTED POINTS: {json.dumps(answer_points or [], ensure_ascii=False)}
JOB DESCRIPTION (context): {_clip(jd_text, 2500) or "(none)"}
STUDENT ANSWER: {_clip(answer, 4000)}"""
    data = _ensure_dict(await generate_json(system=GROUND_RULES, prompt=prompt, temperature=0.2))
    for key in ("score", "technical_accuracy", "structure", "communication", "relevance_to_jd"):
        try:
            data[key] = max(0, min(100, int(round(float(data.get(key, 0))))))
        except (TypeError, ValueError):
            data[key] = 0
    for key in ("strengths", "gaps"):
        data[key] = [str(x) for x in (data.get(key) or [])][:6]
    return data


def _ensure_dict(data: Any) -> dict[str, Any]:
    if isinstance(data, list) and data and isinstance(data[0], dict):
        return data[0]
    return data if isinstance(data, dict) else {}
