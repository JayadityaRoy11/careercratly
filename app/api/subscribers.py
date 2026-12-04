from typing import Any

from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel, Field

from app.core.exceptions import AppError
from app.services.notifications import send_digest, smtp_configured
from app.services.subscribers import ValidationError, get_subscriber_store

router = APIRouter(prefix="/subscribers", tags=["subscribers"])


class SubscribeRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=254)
    phone: str = Field(max_length=20)
    language: str = "en"
    consent: bool = Field(description="Must be true: consent to store details and send job alerts.")


class ProfileUpdate(BaseModel):
    target_role: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=60)
    employment_type: str | None = Field(default=None, max_length=20)
    skills: list[str] | None = None
    missing_skills: list[str] | None = None
    resume_score: int | None = Field(default=None, ge=0, le=100)
    top_tip: str | None = Field(default=None, max_length=500)
    language: str | None = None


class SubscriberPublic(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    language: str
    target_role: str | None = None
    location: str | None = None
    employment_type: str | None = None
    skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    resume_score: int | None = None
    last_notified_at: str | None = None
    email_delivery: str = "preview"


class NotificationPublic(BaseModel):
    id: str
    channel: str
    subject: str
    body_text: str
    payload: dict[str, Any]
    status: str
    error: str | None = None
    trigger: str
    created_at: str


def _public(sub: dict[str, Any]) -> SubscriberPublic:
    return SubscriberPublic(**{k: v for k, v in sub.items() if k in SubscriberPublic.model_fields},
                            email_delivery="smtp" if smtp_configured() else "preview")


def _require(sub_id: str) -> dict[str, Any]:
    sub = get_subscriber_store().get(sub_id)
    if sub is None:
        raise AppError("Subscriber not found.", code="not_found", status_code=404)
    return sub


@router.post("", response_model=SubscriberPublic, summary="Sign up for personalised job alerts")
async def subscribe(payload: SubscribeRequest) -> SubscriberPublic:
    if not payload.consent:
        raise AppError("Consent is required to save your details and send alerts.", code="consent_required", status_code=400)
    try:
        sub = get_subscriber_store().upsert(
            name=payload.name, email=payload.email, phone=payload.phone, language=payload.language
        )
    except ValidationError as exc:
        raise AppError(str(exc), code="invalid_input", status_code=422) from None
    return _public(sub)


@router.get("/{sub_id}", response_model=SubscriberPublic, summary="Get subscriber profile")
async def get_subscriber(sub_id: str) -> SubscriberPublic:
    return _public(_require(sub_id))


@router.patch("/{sub_id}/profile", response_model=SubscriberPublic, summary="Update career profile used for alerts")
async def update_profile(sub_id: str, payload: ProfileUpdate, background: BackgroundTasks) -> SubscriberPublic:
    store = get_subscriber_store()
    before = _require(sub_id)
    sub = store.update_profile(sub_id, payload.model_dump(exclude_none=True))
    if sub is None:
        raise AppError("Subscriber not found.", code="not_found", status_code=404)
    # First resume analysis -> send the first personalised digest right away.
    if payload.skills is not None and not before.get("skills") and store.count_notifications(sub_id) == 0:
        background.add_task(send_digest, sub_id, trigger="first_analysis")
    return _public(sub)


@router.post("/{sub_id}/notify", response_model=NotificationPublic, summary="Build and send a digest now")
async def notify_now(sub_id: str) -> NotificationPublic:
    sub = _require(sub_id)
    if not sub.get("target_role"):
        raise AppError("Analyze your resume or search jobs first so alerts can be personalised.", code="no_profile", status_code=400)
    record = send_digest(sub_id, trigger="manual")
    return NotificationPublic(**record)  # type: ignore[arg-type]


@router.get("/{sub_id}/notifications", response_model=list[NotificationPublic], summary="Notification history")
async def list_notifications(sub_id: str) -> list[NotificationPublic]:
    _require(sub_id)
    return [NotificationPublic(**row) for row in get_subscriber_store().list_notifications(sub_id)]


@router.delete("/{sub_id}", summary="Unsubscribe and delete all stored data")
async def unsubscribe(sub_id: str) -> dict[str, bool]:
    deleted = get_subscriber_store().delete(sub_id)
    if not deleted:
        raise AppError("Subscriber not found.", code="not_found", status_code=404)
    return {"deleted": True}
