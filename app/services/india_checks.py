"""Resume checks based on what Indian campus and fresher recruiters screen for.

These encode common hiring practice for DS / AI roles in India (Naukri, Internshala
and campus placement screens): a reachable Indian phone number, CGPA/percentage,
internships, GitHub/Kaggle proof of work, certifications (NPTEL, Coursera, Kaggle,
cloud), quantified ML results and a 1-2 page length. Each check is transparent:
it says what was looked for and how to fix it.
"""

from __future__ import annotations

import re
from typing import Any

EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
INDIAN_PHONE_RE = re.compile(r"(?:\+?91[\s-]?)?(?:0)?[6-9]\d{4}[\s-]?\d{5}\b")
GITHUB_RE = re.compile(r"github\.com/[\w-]+", re.I)
LINKEDIN_RE = re.compile(r"linkedin\.com/in/[\w-]+", re.I)
PORTFOLIO_RE = re.compile(
    r"(kaggle\.com/[\w-]+|huggingface\.co/[\w-]+|[\w-]+\.github\.io|medium\.com/@?[\w-]+|"
    r"streamlit\.app|vercel\.app|netlify\.app|leetcode\.com/[\w-]+)",
    re.I,
)
DEGREE_RE = re.compile(
    r"\b(b\.?\s?tech|b\.?\s?e\.?\b|bachelor|b\.?\s?sc|bca|mca|m\.?\s?tech|m\.?\s?sc|m\.?\s?e\.?\b|"
    r"master|ph\.?d|diploma|bba|mba|b\.?\s?com|integrated)",
    re.I,
)
SCORE_RE = re.compile(
    r"\b(cgpa|gpa|sgpa|cpi)\b\s*[:\-]?\s*\d{1,2}(\.\d{1,2})?|\d{1,2}(\.\d{1,2})?\s*/\s*10\b|\b\d{2}(\.\d{1,2})?\s*%",
    re.I,
)
SCHOOL_RE = re.compile(r"\b(class\s*(x|xii|10|12)(th)?|12th|10th|hsc|ssc|cbse|icse|senior secondary)\b", re.I)
INTERNSHIP_RE = re.compile(r"\b(intern(ship)?s?|trainee|apprentice)\b", re.I)
CERT_RE = re.compile(
    r"\b(certifi(ed|cate|cation)s?|nptel|swayam|coursera|udemy|great learning|kaggle learn|"
    r"aws certified|azure|google cloud|ibm|deeplearning\.ai|simplilearn|analytics vidhya)\b",
    re.I,
)
ML_METRIC_RE = re.compile(
    r"\b(accuracy|precision|recall|f1|auc|roc|rmse|mae|mape|r2|r²|bleu|rouge|map@?\d*|iou|latency)\b"
    r"[^.\n]{0,40}?\d|\d+(\.\d+)?\s*%",
    re.I,
)
ACHIEVEMENT_RE = re.compile(
    r"\b(hackathon|kaggle (competition|expert|master)|smart india hackathon|sih|rank(ed)?|winner|"
    r"finalist|published|publication|paper|ieee|springer|open[- ]source|gsoc|leetcode|codechef|codeforces)\b",
    re.I,
)
SUMMARY_RE = re.compile(r"\b(summary|objective|profile|about me)\b", re.I)
OVERSHARE_RE = re.compile(
    r"\b(date of birth|d\.?o\.?b|marital status|father'?s name|mother'?s name|religion|caste|"
    r"nationality|gender\s*:|declaration)\b",
    re.I,
)


def _check(cid: str, label: str, weight: float, passed: float, detail: str, tip: str) -> dict[str, Any]:
    return {
        "id": cid,
        "label": label,
        "weight": weight,
        "score": round(max(0.0, min(1.0, passed)), 2),
        "passed": passed >= 0.99,
        "detail": detail,
        "tip": tip,
    }


def run_india_checks(text: str, *, pages: int | None = None) -> dict[str, Any]:
    words = len(text.split())
    checks: list[dict[str, Any]] = []

    has_email = bool(EMAIL_RE.search(text))
    has_phone = bool(INDIAN_PHONE_RE.search(text))
    checks.append(
        _check(
            "contact",
            "Email + Indian mobile number",
            1.0,
            (0.5 if has_email else 0) + (0.5 if has_phone else 0),
            f"Email {'found' if has_email else 'missing'}; Indian mobile {'found' if has_phone else 'missing'}.",
            "Put a professional email and a +91 10-digit mobile number in the header; recruiters call before emailing.",
        )
    )

    gh, li, pf = bool(GITHUB_RE.search(text)), bool(LINKEDIN_RE.search(text)), bool(PORTFOLIO_RE.search(text))
    checks.append(
        _check(
            "links",
            "GitHub / LinkedIn / Kaggle links",
            1.5,
            0.5 * gh + 0.25 * li + 0.25 * pf,
            f"GitHub {'yes' if gh else 'no'}, LinkedIn {'yes' if li else 'no'}, Kaggle/portfolio/HF {'yes' if pf else 'no'}.",
            "For DS/AI roles, a GitHub link with pinned project repos is close to mandatory. "
            "Add LinkedIn and a Kaggle, Hugging Face or deployed-demo link.",
        )
    )

    has_degree, has_score = bool(DEGREE_RE.search(text)), bool(SCORE_RE.search(text))
    checks.append(
        _check(
            "academics",
            "Degree with CGPA / percentage",
            1.5,
            (0.5 if has_degree else 0) + (0.5 if has_score else 0),
            f"Degree {'found' if has_degree else 'not found'}; CGPA/percentage {'found' if has_score else 'not found'}"
            f"{'; Class X/XII listed' if SCHOOL_RE.search(text) else ''}.",
            "Indian campus and fresher screens often filter by CGPA (e.g., 7.0/10 or 60%+). "
            "Write it as 'CGPA: 8.2/10' next to your degree, college and graduation year.",
        )
    )

    internships = len(INTERNSHIP_RE.findall(text))
    checks.append(
        _check(
            "internships",
            "Internship / industry experience",
            1.5,
            min(1.0, internships / 2),
            f"{internships} internship/trainee mention(s) found.",
            "List internships first under Experience with company, dates and 2-3 result-focused bullets. "
            "Virtual internships (Forage, AICTE, IBM SkillsBuild) also count if real.",
        )
    )

    certs = len(set(m.group(0).lower() for m in CERT_RE.finditer(text)))
    checks.append(
        _check(
            "certifications",
            "Certifications (NPTEL, Coursera, Kaggle, cloud)",
            1.0,
            min(1.0, certs / 2),
            f"{certs} certification signal(s) found.",
            "Add a Certifications section. NPTEL (IIT/IISc) with Elite/Silver, Coursera, Kaggle Learn "
            "and AWS/Azure/GCP certificates are well recognised by Indian recruiters.",
        )
    )

    metrics = len(ML_METRIC_RE.findall(text))
    checks.append(
        _check(
            "ml_results",
            "Quantified ML results (accuracy, F1, RMSE, %)",
            1.5,
            min(1.0, metrics / 3),
            f"{metrics} quantified result(s) found.",
            "Each project should state a real metric: 'XGBoost churn model, F1 0.86 on 7k rows' "
            "or 'cut report time by 40%'. Never invent numbers.",
        )
    )

    achievements = len(ACHIEVEMENT_RE.findall(text))
    checks.append(
        _check(
            "achievements",
            "Hackathons, Kaggle, publications, coding profiles",
            0.75,
            min(1.0, achievements / 2),
            f"{achievements} achievement signal(s) found.",
            "Mention Smart India Hackathon, Kaggle competitions, college tech fests, research papers or open-source contributions.",
        )
    )

    has_summary = bool(SUMMARY_RE.search(text))
    checks.append(
        _check(
            "summary",
            "Short professional summary / objective",
            0.5,
            1.0 if has_summary else 0.0,
            "Summary/objective section " + ("found." if has_summary else "not found."),
            "Add a 2-line summary naming the target role and your strongest DS/AI tools.",
        )
    )

    if pages is not None and pages > 0:
        length_ok = 1.0 if pages <= 2 else 0.4
        length_detail = f"{pages} page(s), about {words} words."
    else:
        length_ok = 1.0 if 250 <= words <= 900 else 0.5
        length_detail = f"About {words} words."
    checks.append(
        _check(
            "length",
            "Length: 1 page (fresher) or max 2 pages",
            0.75,
            length_ok,
            length_detail,
            "Freshers should aim for one page; two pages only with real internship or work experience.",
        )
    )

    overshare = sorted(set(m.group(0).lower() for m in OVERSHARE_RE.finditer(text)))
    checks.append(
        _check(
            "personal_details",
            "No unnecessary personal details",
            0.5,
            0.0 if overshare else 1.0,
            ("Found: " + ", ".join(overshare)) if overshare else "No DOB, marital status, father's name or declaration found.",
            "Modern Indian tech recruiters and ATS do not need DOB, marital status, father's name, religion, photo "
            "or a 'Declaration' line. Use the space for projects instead.",
        )
    )

    total_weight = sum(c["weight"] for c in checks)
    score = sum(c["weight"] * c["score"] for c in checks) / total_weight
    return {
        "score": round(score, 4),
        "checks": checks,
        "standard": "Indian DS/AI fresher & early-career hiring practices",
    }
