from __future__ import annotations

from typing import Any

import httpx

from app.core.config import settings
from app.core.urls import is_safe_http_url
from app.providers.jobs.base import JobFilters, ProviderStatus

ADZUNA_URL = "https://api.adzuna.com/v1/api/jobs/{country}/search/1"

# Words that keep an Adzuna search inside the DS / AI niche when no role is given.
# Adzuna "what_or" matches any of the space-separated words.
DEFAULT_ANY_WORDS = "scientist analyst analytics \"machine learning\" ML AI NLP MLOps"


class AdzunaJobProvider:
    """Live India listings via the official Adzuna API (free developer key)."""

    name = "adzuna"

    def status(self) -> ProviderStatus:
        if not settings.adzuna_app_id.strip() or not settings.adzuna_app_key.strip():
            return ProviderStatus(
                provider=self.name,
                status="not_configured",
                message="Add ADZUNA_APP_ID and ADZUNA_APP_KEY (free at developer.adzuna.com) for live India listings.",
                live=False,
            )
        return ProviderStatus(
            provider=self.name,
            status="connected",
            message="Live listings from Adzuna India.",
            live=True,
        )

    def search(self, filters: JobFilters) -> list[dict[str, Any]]:
        if self.status().status != "connected":
            return []
        params: dict[str, Any] = {
            "app_id": settings.adzuna_app_id,
            "app_key": settings.adzuna_app_key,
            "results_per_page": 20,
            "content-type": "application/json",
        }
        if filters.role:
            params["what"] = filters.role
        else:
            params["what_or"] = DEFAULT_ANY_WORDS
        if filters.location and filters.location.lower() != "remote":
            params["where"] = filters.location
        if filters.employment_type == "full_time":
            params["full_time"] = 1
        elif filters.employment_type == "part_time":
            params["part_time"] = 1
        try:
            response = httpx.get(
                ADZUNA_URL.format(country=settings.adzuna_country or "in"),
                params=params,
                timeout=8.0,
            )
            response.raise_for_status()
            rows = response.json().get("results") or []
        except Exception:
            return []

        from app.services.skill_extractor import get_skill_extractor

        extractor = get_skill_extractor()
        jobs: list[dict[str, Any]] = []
        for row in rows:
            url = str(row.get("redirect_url") or "")
            if not is_safe_http_url(url):
                continue
            title = str(row.get("title") or "Untitled")
            description = str(row.get("description") or "")
            contract = str(row.get("contract_time") or "")
            text_blob = f"{title} {description}"
            jobs.append(
                {
                    "id": f"adzuna-{row.get('id')}",
                    "title": title,
                    "company": (row.get("company") or {}).get("display_name") or "Unknown",
                    "location": (row.get("location") or {}).get("display_name") or "India",
                    "work_mode": "remote" if "remote" in text_blob.lower() else "onsite",
                    "employment_type": "internship"
                    if "intern" in title.lower()
                    else ("part_time" if contract == "part_time" else "full_time"),
                    "skills": extractor.extract(text_blob)[:10],
                    "description": description,
                    "source": "adzuna",
                    "external_url": url,
                    "posted_date": str(row.get("created") or "")[:10],
                    "source_logo": "adzuna",
                }
            )
        return jobs
