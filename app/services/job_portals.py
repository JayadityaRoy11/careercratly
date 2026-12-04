"""Deep links to Indian job portals.

We never scrape these sites. We build the same search URL a student would get by
typing the role and city into the portal's own search box, and open it in a new tab.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import quote_plus

# Portal city slugs differ from how people type city names.
CITY_ALIASES: dict[str, str] = {
    "bengaluru": "bangalore",
    "bangalore": "bangalore",
    "gurugram": "gurgaon",
    "gurgaon": "gurgaon",
    "delhi": "delhi-ncr",
    "delhi ncr": "delhi-ncr",
    "new delhi": "delhi-ncr",
    "noida": "noida",
    "mumbai": "mumbai",
    "navi mumbai": "navi-mumbai",
    "pune": "pune",
    "hyderabad": "hyderabad",
    "chennai": "chennai",
    "kolkata": "kolkata",
    "ahmedabad": "ahmedabad",
    "jaipur": "jaipur",
    "kochi": "kochi",
    "indore": "indore",
    "chandigarh": "chandigarh",
    "remote": "remote",
}

PORTALS: list[dict[str, str]] = [
    {"id": "naukri", "name": "Naukri.com", "best_for": "Largest Indian job board - freshers & experienced"},
    {"id": "internshala", "name": "Internshala", "best_for": "Internships and fresher jobs for students"},
    {"id": "linkedin", "name": "LinkedIn Jobs", "best_for": "Product companies, referrals, networking"},
    {"id": "indeed", "name": "Indeed India", "best_for": "Wide coverage across companies"},
    {"id": "foundit", "name": "foundit (Monster India)", "best_for": "MNC and IT services roles"},
    {"id": "instahyre", "name": "Instahyre", "best_for": "Tech roles at funded startups and product firms"},
    {"id": "wellfound", "name": "Wellfound", "best_for": "Startup jobs, often with salary shown"},
    {"id": "cutshort", "name": "Cutshort", "best_for": "Tech startups, skill-based matching"},
    {"id": "google", "name": "Google Jobs", "best_for": "Aggregates listings from many career pages"},
]


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def _city(location: str | None) -> tuple[str, str]:
    """Return (portal slug, display name) for a location, or ("", "") for all-India."""
    if not location:
        return "", ""
    raw = location.split(",")[0].strip()
    key = raw.lower()
    if key in {"india", "any", "all"}:
        return "", ""
    return CITY_ALIASES.get(key, _slug(raw)), raw


def build_portal_links(
    *,
    role: str,
    location: str | None = None,
    employment_type: str | None = None,
) -> list[dict[str, Any]]:
    role = (role or "Data Scientist").strip()
    is_internship = (employment_type or "").lower() == "internship"
    keyword = f"{role} intern" if is_internship and "intern" not in role.lower() else role
    role_slug = _slug(role)
    q = quote_plus(keyword)
    city_slug, city_name = _city(location)
    loc_q = quote_plus(city_name or "India")
    in_city = f"-in-{city_slug}" if city_slug else ""

    urls: dict[str, str] = {
        "naukri": f"https://www.naukri.com/{role_slug}-jobs{in_city}",
        "internshala": (
            f"https://internshala.com/internships/keywords-{role_slug}"
            if is_internship
            else f"https://internshala.com/jobs/keywords-{role_slug}"
        ),
        "linkedin": f"https://www.linkedin.com/jobs/search/?keywords={q}&location={loc_q}",
        "indeed": f"https://in.indeed.com/jobs?q={q}&l={quote_plus(city_name)}",
        "foundit": f"https://www.foundit.in/srp/results?query={q}&locations={quote_plus(city_name)}",
        "instahyre": f"https://www.instahyre.com/{role_slug}-jobs{in_city if city_slug != 'remote' else ''}/",
        "wellfound": (
            f"https://wellfound.com/role/l/{role_slug}/{city_slug}"
            if city_slug and city_slug != "remote"
            else f"https://wellfound.com/role/{role_slug}"
        ),
        "cutshort": f"https://cutshort.io/jobs/{role_slug}-jobs",
        "google": f"https://www.google.com/search?q={q}+jobs+in+{loc_q}&ibp=htl;jobs",
    }
    return [{**portal, "url": urls[portal["id"]], "query": keyword, "location": city_name or "India"} for portal in PORTALS]
