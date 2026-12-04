"""Resume vs Job Description matching — deterministic and explainable.

Inspired by how Jobscan (match rate + hard/soft skill table), Resume Worded
(line-by-line bullet feedback) and Naukri/LinkedIn (profile completeness) present
results. The score never depends on the LLM; Gemini only adds suggestions on top.
"""

from __future__ import annotations

import re
from typing import Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.data.loader import load_skills
from app.services.ats_analyzer import RELATED_SKILLS, _experience_relevance, _section_completeness
from app.services.india_checks import run_india_checks
from app.services.resume_intelligence import build_intelligence
from app.services.skill_extractor import get_skill_extractor

PREFERRED_HEADER = re.compile(
    r"(preferred|nice[\s-]to[\s-]have|good[\s-]to[\s-]have|bonus|desirable|plus points?|added advantage|optional)",
    re.I,
)
REQUIRED_HEADER = re.compile(
    r"^(requirements?|qualifications?|must[\s-]have|required|what you('| wi)ll need|skills|responsibilities|"
    r"what we('re| are) looking for|key skills|eligibility|role|about the role|job description)\b",
    re.I,
)
YEARS = re.compile(r"(\d{1,2})\s*(?:\+|plus)?\s*(?:-|–|to)?\s*(\d{1,2})?\s*\+?\s*(?:years?|yrs)", re.I)
DEGREE = re.compile(r"\b(b\.?\s?tech|b\.?e\.?|bachelor'?s?|m\.?\s?tech|master'?s?|m\.?sc|b\.?sc|ph\.?d|mba|mca|bca)\b", re.I)

SOFT_SKILLS = {
    "Communication": ["communication", "communicate", "articulate"],
    "Teamwork": ["teamwork", "team player", "collaborat", "cross-functional"],
    "Problem solving": ["problem solving", "problem-solving", "solve problems"],
    "Analytical thinking": ["analytical", "critical thinking"],
    "Stakeholder management": ["stakeholder"],
    "Ownership": ["ownership", "self-starter", "self starter", "proactive"],
    "Leadership": ["leadership", "lead a team", "mentor"],
    "Presentation": ["presentation", "storytelling", "present findings"],
    "Attention to detail": ["attention to detail", "detail-oriented", "detail oriented"],
    "Learning agility": ["fast learner", "quick learner", "eager to learn", "curious"],
}


class EmptyJobDescriptionError(Exception):
    pass


def analyze_resume_against_jd(
    *, resume_text: str, jd_text: str, pages: int | None = None, job_title: str | None = None
) -> dict[str, Any]:
    jd_text = (jd_text or "").strip()
    if len(jd_text) < 80:
        raise EmptyJobDescriptionError("The job description is too short. Paste the full JD (at least a few lines).")

    extractor = get_skill_extractor()
    required_zone, preferred_zone = _split_jd(jd_text)
    jd_required = extractor.extract(required_zone)
    jd_preferred = [s for s in extractor.extract(preferred_zone) if s not in jd_required]
    if not jd_required and not jd_preferred:
        raise EmptyJobDescriptionError(
            "No recognisable technical skills were found in this job description. Paste the full JD including requirements."
        )
    if not jd_required:
        jd_required, jd_preferred = jd_preferred, []

    resume_skills = extractor.extract(resume_text)
    resume_set = set(resume_skills)

    matched_required = [s for s in jd_required if s in resume_set]
    matched_preferred = [s for s in jd_preferred if s in resume_set]
    missing_required = [s for s in jd_required if s not in resume_set]
    missing_preferred = [s for s in jd_preferred if s not in resume_set]
    partial = _partials(resume_set, missing_required + missing_preferred)
    partial_skills = {p["skill"] for p in partial}

    req_cov = len(matched_required) / len(jd_required) if jd_required else 1.0
    # Related skills earn half credit — e.g. MySQL when the JD asks for PostgreSQL.
    req_cov_adj = min(1.0, req_cov + 0.5 * len([s for s in missing_required if s in partial_skills]) / max(1, len(jd_required)))
    pref_cov = len(matched_preferred) / len(jd_preferred) if jd_preferred else 1.0
    similarity = _similarity(resume_text, jd_text)
    experience = _experience_relevance(resume_text)
    sections = _section_completeness(resume_text)
    india = run_india_checks(resume_text, pages=pages)

    requirements = _requirements(jd_text, resume_text)
    soft = _soft_skills(jd_text, resume_text)

    score = round(
        45 * req_cov_adj
        + 12 * pref_cov
        + 15 * similarity
        + 10 * experience
        + 6 * sections
        + 12 * india["score"]
    )
    score = max(0, min(100, score))
    title = (job_title or "").strip() or _guess_title(jd_text)

    keyword_table = _keyword_table(jd_text, resume_text, jd_required, jd_preferred, resume_set, partial_skills)

    pseudo_role = {
        "name": title,
        "slug": "custom_jd",
        "required_skills": jd_required,
        "preferred_skills": jd_preferred,
        "optional_skills": [],
        "recommended_project_themes": [],
        "recommended_certifications": [],
    }
    intelligence = build_intelligence(text=resume_text, role=pseudo_role, extracted=resume_skills)

    strengths: list[str] = []
    if matched_required:
        strengths.append(f"You already show {len(matched_required)} of {len(jd_required)} must-have skills: {', '.join(matched_required[:6])}.")
    if matched_preferred:
        strengths.append(f"Bonus skills from the JD found: {', '.join(matched_preferred[:5])}.")
    if similarity >= 0.25:
        strengths.append("Your wording overlaps well with the JD's language.")
    if requirements["degree_match"]:
        strengths.append("Your education matches the degree the JD mentions.")
    for check in india["checks"]:
        if check["passed"] and check["id"] in {"links", "internships", "ml_results"}:
            strengths.append(f"Recruiter signal present: {check['label']}.")

    improvements: list[str] = []
    for skill in missing_required[:6]:
        hint = next((p["note"] for p in partial if p["skill"] == skill), None)
        if hint:
            improvements.append(f"JD requires {skill}. {hint} — name {skill} explicitly if you have used it.")
        else:
            improvements.append(f"JD requires {skill}. Add a project or bullet that proves it (only if real).")
    if similarity < 0.15:
        improvements.append("Mirror the JD's exact phrasing for skills you genuinely have — ATS matches words, not meaning.")
    missing_soft = [s["skill"] for s in soft if s["in_jd"] and not s["in_resume"]]
    if missing_soft:
        improvements.append(f"Show soft skills the JD asks for through a bullet example: {', '.join(missing_soft[:3])}.")
    if requirements["years_required"] and not requirements["years_found_in_resume"]:
        improvements.append(
            f"JD asks for ~{requirements['years_required']} year(s) of experience — highlight internships and project durations."
        )
    if intelligence["bullet_analysis"]["weak_count"]:
        improvements.append(
            f"{intelligence['bullet_analysis']['weak_count']} bullet(s) are vague or lack a measurable result — see line-by-line feedback."
        )
    for check in sorted((c for c in india["checks"] if not c["passed"]), key=lambda c: -c["weight"])[:2]:
        improvements.append(check["tip"])

    return {
        "mode": "jd",
        "score": score,
        "score_label": "JD Match Rate",
        "match_band": _band(score),
        "job_title": title,
        "jd_skills": {"required": jd_required, "preferred": jd_preferred},
        "matched_skills": matched_required + matched_preferred,
        "missing_required": missing_required,
        "missing_preferred": missing_preferred,
        "partial_matches": partial,
        "keyword_table": keyword_table,
        "soft_skills": soft,
        "requirements": requirements,
        "extracted_skills": resume_skills,
        "strengths": strengths or ["Start by adding the JD's must-have skills you genuinely have."],
        "improvements": improvements[:10],
        "components": {
            "required_skill_coverage": round(req_cov_adj, 4),
            "preferred_skill_coverage": round(pref_cov, 4),
            "jd_language_overlap": round(similarity, 4),
            "experience_project_relevance": round(experience, 4),
            "resume_section_completeness": round(sections, 4),
            "india_hiring_standards": round(india["score"], 4),
        },
        "weights": {
            "required_skill_coverage": 45,
            "preferred_skill_coverage": 12,
            "jd_language_overlap": 15,
            "experience_project_relevance": 10,
            "resume_section_completeness": 6,
            "india_hiring_standards": 12,
        },
        "profile_completeness": _completeness(intelligence),
        "india_checks": india,
        "intelligence": intelligence,
        "disclaimer": (
            "Explainable JD Match Rate: skills the JD asks for vs skills your resume shows, language overlap, "
            "experience signals and Indian recruiter checks. Not any company's proprietary ATS rank."
        ),
    }


def _split_jd(jd: str) -> tuple[str, str]:
    required: list[str] = []
    preferred: list[str] = []
    zone = "required"
    for raw in jd.splitlines():
        line = raw.strip()
        if not line:
            continue
        short = len(line) < 70
        if short and PREFERRED_HEADER.search(line):
            zone = "preferred"
            rest = PREFERRED_HEADER.split(line, maxsplit=1)[-1]
            if len(rest.strip(" :-")) > 3:
                preferred.append(rest)
            continue
        if short and REQUIRED_HEADER.match(line):
            zone = "required"
            continue
        # Inline markers: "Experience with Docker is a plus"
        if zone == "required" and re.search(r"\b(is a plus|is an advantage|nice to have|good to have|preferred)\b", line, re.I):
            preferred.append(line)
            continue
        (preferred if zone == "preferred" else required).append(line)
    return "\n".join(required), "\n".join(preferred)


def _similarity(a: str, b: str) -> float:
    if not a.strip() or not b.strip():
        return 0.0
    vec = TfidfVectorizer(lowercase=True, ngram_range=(1, 2), stop_words="english", min_df=1)
    matrix = vec.fit_transform([a, b])
    return max(0.0, min(1.0, float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])))


def _partials(resume_set: set[str], missing: list[str]) -> list[dict[str, str]]:
    out = []
    for skill in missing:
        overlap = sorted(RELATED_SKILLS.get(skill, set()) & resume_set)
        if overlap:
            out.append({"skill": skill, "related_found": ", ".join(overlap), "note": f"Related skill(s) found: {', '.join(overlap)}"})
    return out


_ALIASES: dict[str, list[str]] | None = None


def _aliases() -> dict[str, list[str]]:
    global _ALIASES
    if _ALIASES is None:
        _ALIASES = {s["name"]: [s["name"], *(s.get("aliases") or [])] for s in load_skills()}
    return _ALIASES


def _count(text: str, skill: str) -> int:
    total = 0
    for term in _aliases().get(skill, [skill]):
        if not term.strip():
            continue
        total += len(re.findall(rf"(?<![\w+#]){re.escape(term)}(?![\w+#])", text, re.I))
    return total


def _keyword_table(jd, resume, required, preferred, resume_set, partial_skills) -> list[dict[str, Any]]:
    rows = []
    for importance, skills in (("required", required), ("preferred", preferred)):
        for skill in skills:
            status = "matched" if skill in resume_set else ("partial" if skill in partial_skills else "missing")
            rows.append(
                {
                    "skill": skill,
                    "importance": importance,
                    "jd_mentions": max(1, _count(jd, skill)),
                    "resume_mentions": _count(resume, skill),
                    "status": status,
                }
            )
    order = {"missing": 0, "partial": 1, "matched": 2}
    rows.sort(key=lambda r: (r["importance"] != "required", order[r["status"]], -r["jd_mentions"]))
    return rows


def _soft_skills(jd: str, resume: str) -> list[dict[str, Any]]:
    jd_l, cv_l = jd.lower(), resume.lower()
    rows = []
    for skill, cues in SOFT_SKILLS.items():
        in_jd = any(c in jd_l for c in cues)
        if not in_jd:
            continue
        rows.append({"skill": skill, "in_jd": True, "in_resume": any(c in cv_l for c in cues)})
    return rows


def _requirements(jd: str, resume: str) -> dict[str, Any]:
    years = [int(m.group(1)) for m in YEARS.finditer(jd) if int(m.group(1)) <= 20]
    years_required = min(years) if years else None
    resume_years = [int(m.group(1)) for m in YEARS.finditer(resume) if int(m.group(1)) <= 40]
    jd_degrees = sorted({_norm_degree(m.group(1)) for m in DEGREE.finditer(jd)})
    cv_degrees = sorted({_norm_degree(m.group(1)) for m in DEGREE.finditer(resume)})
    fresher = bool(re.search(r"\b(fresher|freshers|entry[\s-]level|0\s*-\s*\d\s*years?|graduate|intern(ship)?)\b", jd, re.I))
    return {
        "years_required": years_required,
        "years_found_in_resume": bool(resume_years) or bool(re.search(r"\bintern", resume, re.I)),
        "fresher_friendly": fresher or (years_required is not None and years_required <= 1),
        "degrees_in_jd": jd_degrees,
        "degrees_in_resume": cv_degrees,
        "degree_match": (not jd_degrees) or bool(set(jd_degrees) & set(cv_degrees)),
    }


def _norm_degree(raw: str) -> str:
    r = raw.lower().replace(" ", "").replace(".", "")
    if r.startswith(("btech", "be", "bachelor", "bsc", "bca")):
        return "Bachelor's"
    if r.startswith(("mtech", "master", "msc", "mca", "mba")):
        return "Master's"
    if r.startswith("phd"):
        return "PhD"
    return raw


def _guess_title(jd: str) -> str:
    for raw in jd.splitlines()[:6]:
        line = raw.strip(" :-*#\t")
        m = re.match(r"^(?:job title|position|role)\s*[:\-]\s*(.+)$", line, re.I)
        if m:
            return m.group(1)[:80]
        if 3 <= len(line) <= 70 and not line.endswith("."):
            return line[:80]
    return "Target job"


def _band(score: int) -> dict[str, str]:
    if score >= 75:
        return {"label": "Strong match", "advice": "Apply — fine-tune the few gaps below first."}
    if score >= 55:
        return {"label": "Good match — tailor it", "advice": "Close the must-have gaps and mirror JD wording, then apply."}
    if score >= 35:
        return {"label": "Partial match", "advice": "Add proof for the missing must-have skills before applying."}
    return {"label": "Low match", "advice": "This JD needs skills your resume doesn't show yet. Build them or pick a closer role."}


def _completeness(intel: dict[str, Any]) -> dict[str, Any]:
    checks = [
        ("Email", intel["contact"]["email_found"]),
        ("Phone", intel["contact"]["phone_found"]),
        ("GitHub / LinkedIn / portfolio link", bool(intel["contact"]["links_found"])),
        ("Summary", intel["detected_sections"].get("summary", False)),
        ("Skills section", intel["detected_sections"].get("skills", False)),
        ("Projects", intel["detected_sections"].get("projects", False)),
        ("Experience / internships", intel["detected_sections"].get("experience", False)),
        ("Education", intel["detected_sections"].get("education", False)),
        ("Certifications", intel["detected_sections"].get("certifications", False)),
        ("Achievements", intel["detected_sections"].get("achievements", False)),
    ]
    done = sum(1 for _, ok in checks if ok)
    return {
        "percent": round(100 * done / len(checks)),
        "items": [{"label": label, "done": ok} for label, ok in checks],
    }
