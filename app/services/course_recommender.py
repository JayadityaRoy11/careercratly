from __future__ import annotations

from typing import Any
from urllib.parse import quote_plus

from app.core.config import settings
from app.providers.courses import get_course_provider

# Search pages on popular platforms (no scraping; plain links the student opens).
EXPLORE_TEMPLATES: list[tuple[str, str]] = [
    ("Udemy", "https://www.udemy.com/courses/search/?q={q}"),
    ("Coursera", "https://www.coursera.org/search?query={q}"),
    ("Great Learning", "https://www.mygreatlearning.com/academy/search?keyword={q}"),
    ("edX", "https://www.edx.org/search?q={q}"),
    ("NPTEL", "https://nptel.ac.in/courses"),
    ("YouTube (Hindi)", "https://www.youtube.com/results?search_query={q}+in+hindi+full+course"),
]


def explore_links(skill: str) -> list[dict[str, str]]:
    q = quote_plus(skill)
    return [{"provider": name, "url": template.format(q=q)} for name, template in EXPLORE_TEMPLATES]


def recommend_courses(missing_skills: list[str]) -> dict[str, Any]:
    provider = get_course_provider()
    unique: list[str] = []
    seen: set[str] = set()
    for skill in missing_skills:
        key = skill.strip()
        if not key or key.lower() in seen:
            continue
        seen.add(key.lower())
        unique.append(key)

    recommendations = []
    for skill in unique:
        courses = provider.recommend(skill, limit=settings.max_courses_per_skill)
        recommendations.append({"skill": skill, "courses": courses, "explore_links": explore_links(skill)})
    return {"recommendations": recommendations}
