"""Personalised job + learning digests for subscribers.

A digest is built from the subscriber's saved profile (target role, location,
resume skills and skill gaps). It is emailed when SMTP is configured; otherwise it
is stored with status "preview" so it can be shown inside the app.
"""

from __future__ import annotations

import asyncio
import logging
import smtplib
from email.message import EmailMessage
from html import escape
from typing import Any

from app.core.config import settings
from app.providers.jobs import JobFilters, get_job_aggregator
from app.services.course_recommender import recommend_courses
from app.services.job_portals import build_portal_links
from app.services.subscribers import SubscriberStore, get_subscriber_store

logger = logging.getLogger(__name__)

TEXT = {
    "en": {
        "subject": "{name}, {n} {role} openings + what to learn next",
        "hello": "Hi {name},",
        "intro": "Here is your personalised {role} update from CareerCratly.AI.",
        "jobs": "Jobs that match your resume",
        "match": "match",
        "portals": "Search live listings",
        "courses": "Close your skill gaps",
        "tip": "Resume tip",
        "footer": "You get this because you signed up on CareerCratly.AI. Unsubscribe: {link}",
        "demo": "(demo listing)",
    },
    "hi": {
        "subject": "{name}, {role} की {n} नौकरियाँ + आगे क्या सीखें",
        "hello": "नमस्ते {name},",
        "intro": "CareerCratly.AI से आपका व्यक्तिगत {role} अपडेट।",
        "jobs": "आपके रिज़्यूमे से मेल खाती नौकरियाँ",
        "match": "मेल",
        "portals": "लाइव नौकरियाँ खोजें",
        "courses": "स्किल गैप भरें",
        "tip": "रिज़्यूमे सुझाव",
        "footer": "आपने CareerCratly.AI पर साइन अप किया है। सदस्यता रद्द करें: {link}",
        "demo": "(डेमो लिस्टिंग)",
    },
}


def smtp_configured() -> bool:
    return bool(settings.smtp_host.strip() and (settings.smtp_from.strip() or settings.smtp_user.strip()))


def _rank_jobs(sub: dict[str, Any]) -> list[dict[str, Any]]:
    skills = set(sub.get("skills") or [])
    role = sub.get("target_role") or ""
    aggregator = get_job_aggregator()
    filters = JobFilters(role=role, location=sub.get("location") or None, employment_type=sub.get("employment_type") or None)
    jobs = aggregator.search(filters)
    if not jobs and filters.location:
        filters.location = None
        jobs = aggregator.search(filters)
    role_ids = {str(job.get("id")) for job in jobs}
    if len(jobs) < 5:
        # Top up with other DS/AI listings; skill overlap decides which are worth sending.
        jobs += [
            job
            for job in aggregator.search(JobFilters(employment_type=filters.employment_type))
            if str(job.get("id")) not in role_ids
        ]
    ranked = []
    for job in jobs:
        job_skills = list(job.get("skills") or [])
        matched = [s for s in job_skills if s in skills]
        score = round(100 * len(matched) / len(job_skills)) if job_skills else 0
        ranked.append(
            {
                "title": job["title"],
                "company": job["company"],
                "location": job["location"],
                "url": job.get("external_url") or "",
                "match_score": score,
                "matched_skills": matched,
                "missing_skills": [s for s in job_skills if s not in skills],
                "salary": job.get("salary"),
                "is_demo": job.get("source") == "mock",
                "_role_match": str(job.get("id")) in role_ids,
            }
        )
    ranked.sort(key=lambda j: (not j["_role_match"], -j["match_score"]))
    for job in ranked:
        job.pop("_role_match")
    return ranked[:5]


def build_digest(sub: dict[str, Any]) -> dict[str, Any]:
    lang = sub.get("language") if sub.get("language") in TEXT else "en"
    t = TEXT[lang]
    role = sub.get("target_role") or "Data Scientist"
    first_name = (sub.get("name") or "").split(" ")[0] or "there"
    jobs = _rank_jobs({**sub, "target_role": role})
    gaps = list(sub.get("missing_skills") or [])[:3]
    course_groups = recommend_courses(gaps)["recommendations"] if gaps else []
    courses = [
        {"skill": group["skill"], **group["courses"][0]}
        for group in course_groups
        if group["courses"]
    ]
    portals = build_portal_links(role=role, location=sub.get("location"), employment_type=sub.get("employment_type"))[:4]
    unsubscribe = f"{settings.public_app_url.rstrip('/')}/alerts?unsubscribe={sub['id']}"

    subject = t["subject"].format(name=first_name, n=len(jobs), role=role)
    lines = [t["hello"].format(name=first_name), "", t["intro"].format(role=role), "", f"== {t['jobs']} =="]
    for job in jobs:
        demo = f" {t['demo']}" if job["is_demo"] else ""
        salary = f" | {job['salary']}" if job.get("salary") else ""
        lines.append(f"- {job['title']} @ {job['company']} ({job['location']}){salary} - {job['match_score']}% {t['match']}{demo}")
        lines.append(f"  {job['url']}")
    lines += ["", f"== {t['portals']} =="]
    lines += [f"- {p['name']}: {p['url']}" for p in portals]
    if courses:
        lines += ["", f"== {t['courses']} =="]
        lines += [f"- {c['skill']}: {c['title']} ({c['provider']}, {c.get('cost') or 'free'}) {c['url']}" for c in courses]
    if sub.get("top_tip"):
        lines += ["", f"== {t['tip']} ==", sub["top_tip"]]
    lines += ["", t["footer"].format(link=unsubscribe)]

    payload = {
        "role": role,
        "language": lang,
        "jobs": jobs,
        "portals": portals,
        "courses": courses,
        "tip": sub.get("top_tip"),
        "unsubscribe_url": unsubscribe,
    }
    return {"subject": subject, "text": "\n".join(lines), "html": _html(payload, t, first_name), "payload": payload}


def _html(payload: dict[str, Any], t: dict[str, str], first_name: str) -> str:
    def link(url: str, label: str) -> str:
        return f'<a href="{escape(url, quote=True)}" style="color:#0f766e">{escape(label)}</a>'

    jobs = "".join(
        f"<li>{link(j['url'], j['title'])} @ {escape(j['company'])} ({escape(j['location'])})"
        f"{' · ' + escape(j['salary']) if j.get('salary') else ''} — <b>{j['match_score']}% {t['match']}</b>"
        f"{' <i>' + t['demo'] + '</i>' if j['is_demo'] else ''}</li>"
        for j in payload["jobs"]
    )
    portals = " · ".join(link(p["url"], p["name"]) for p in payload["portals"])
    courses = "".join(
        f"<li><b>{escape(c['skill'])}</b>: {link(c['url'], c['title'])} ({escape(c['provider'])})</li>"
        for c in payload["courses"]
    )
    tip = f"<h3>{t['tip']}</h3><p>{escape(payload['tip'])}</p>" if payload.get("tip") else ""
    return (
        f"<div style=\"font-family:Arial,sans-serif;max-width:600px\">"
        f"<p>{escape(t['hello'].format(name=first_name))}</p>"
        f"<p>{escape(t['intro'].format(role=payload['role']))}</p>"
        f"<h3>{t['jobs']}</h3><ul>{jobs}</ul>"
        f"<h3>{t['portals']}</h3><p>{portals}</p>"
        f"{'<h3>' + t['courses'] + '</h3><ul>' + courses + '</ul>' if courses else ''}"
        f"{tip}"
        f"<p style=\"color:#666;font-size:12px\">{t['footer'].format(link=link(payload['unsubscribe_url'], 'link'))}</p>"
        f"</div>"
    )


def _send_email(to: str, subject: str, text: str, html: str) -> None:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from or settings.smtp_user
    message["To"] = to
    message.set_content(text)
    message.add_alternative(html, subtype="html")
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
        if settings.smtp_use_tls:
            server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(message)


def send_digest(sub_id: str, *, trigger: str = "manual", store: SubscriberStore | None = None) -> dict[str, Any] | None:
    store = store or get_subscriber_store()
    sub = store.get(sub_id)
    if sub is None:
        return None
    digest = build_digest(sub)
    status, error = "preview", None
    if smtp_configured():
        try:
            _send_email(sub["email"], digest["subject"], digest["text"], digest["html"])
            status = "sent"
        except Exception as exc:  # network/auth errors should not break the app
            logger.warning("Email to subscriber %s failed: %s", sub_id, exc)
            status, error = "failed", str(exc)[:300]
    record = store.add_notification(
        subscriber_id=sub_id,
        channel="email",
        subject=digest["subject"],
        body_text=digest["text"],
        payload=digest["payload"],
        status=status,
        error=error,
        trigger=trigger,
    )
    store.mark_notified(sub_id)
    return record


async def notification_scheduler(stop: asyncio.Event) -> None:
    """Send a digest to every subscriber whose last one is older than the interval."""
    interval_hours = max(settings.notify_interval_hours, 0.05)
    poll_seconds = min(600.0, interval_hours * 3600 / 4)
    while not stop.is_set():
        try:
            for sub in get_subscriber_store().due_for_digest(interval_hours):
                await asyncio.to_thread(send_digest, sub["id"], trigger="scheduled")
        except Exception:
            logger.exception("Notification scheduler tick failed")
        try:
            await asyncio.wait_for(stop.wait(), timeout=poll_seconds)
        except TimeoutError:
            pass
