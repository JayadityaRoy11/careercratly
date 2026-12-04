"""SQLite-backed subscriber store (name, email, phone + career profile).

Uses the standard-library sqlite3 module so no extra dependencies are needed.
A subscriber's UUID doubles as their private access key in this prototype.
"""

from __future__ import annotations

import json
import re
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from threading import Lock
from typing import Any, Iterator
from uuid import uuid4

from app.core.config import settings

EMAIL_RE = re.compile(r"^[\w.+-]+@[\w-]+(\.[\w-]+)+$")
PHONE_DIGITS_RE = re.compile(r"^(?:\+?91|0)?([6-9]\d{9})$")

SCHEMA = """
CREATE TABLE IF NOT EXISTS subscribers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    consent_at TEXT NOT NULL,
    target_role TEXT,
    location TEXT,
    employment_type TEXT,
    skills TEXT NOT NULL DEFAULT '[]',
    missing_skills TEXT NOT NULL DEFAULT '[]',
    resume_score INTEGER,
    top_tip TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_notified_at TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    subscriber_id TEXT NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
    channel TEXT NOT NULL,
    subject TEXT NOT NULL,
    body_text TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL,
    error TEXT,
    trigger TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_sub ON notifications(subscriber_id, created_at);
"""

PROFILE_FIELDS = {
    "target_role",
    "location",
    "employment_type",
    "skills",
    "missing_skills",
    "resume_score",
    "top_tip",
    "language",
}


class ValidationError(ValueError):
    pass


def now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def normalize_email(email: str) -> str:
    value = (email or "").strip().lower()
    if not EMAIL_RE.match(value) or len(value) > 254:
        raise ValidationError("Enter a valid email address.")
    return value


def normalize_phone(phone: str) -> str:
    digits = re.sub(r"[\s\-()]", "", phone or "")
    match = PHONE_DIGITS_RE.match(digits)
    if not match:
        raise ValidationError("Enter a valid 10-digit Indian mobile number (starts with 6-9).")
    return "+91" + match.group(1)


class SubscriberStore:
    def __init__(self, path: str) -> None:
        self.path = path
        self._lock = Lock()
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._memory_conn: sqlite3.Connection | None = None
        with self._conn() as conn:
            conn.executescript(SCHEMA)

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        with self._lock:
            if self.path == ":memory:":
                if self._memory_conn is None:
                    self._memory_conn = sqlite3.connect(":memory:", check_same_thread=False)
                    self._memory_conn.row_factory = sqlite3.Row
                    self._memory_conn.execute("PRAGMA foreign_keys = ON")
                conn = self._memory_conn
                yield conn
                conn.commit()
                return
            conn = sqlite3.connect(self.path)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys = ON")
            try:
                yield conn
                conn.commit()
            finally:
                conn.close()

    # ---------- subscribers ----------
    def upsert(self, *, name: str, email: str, phone: str, language: str = "en") -> dict[str, Any]:
        name = (name or "").strip()
        if not (2 <= len(name) <= 80):
            raise ValidationError("Enter your name (2-80 characters).")
        email = normalize_email(email)
        phone = normalize_phone(phone)
        language = language if language in {"en", "hi"} else "en"
        stamp = now_iso()
        with self._conn() as conn:
            row = conn.execute("SELECT id FROM subscribers WHERE email = ?", (email,)).fetchone()
            if row:
                conn.execute(
                    "UPDATE subscribers SET name=?, phone=?, language=?, active=1, consent_at=?, updated_at=? WHERE id=?",
                    (name, phone, language, stamp, stamp, row["id"]),
                )
                sub_id = row["id"]
            else:
                sub_id = str(uuid4())
                conn.execute(
                    "INSERT INTO subscribers (id, name, email, phone, language, consent_at, created_at, updated_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (sub_id, name, email, phone, language, stamp, stamp, stamp),
                )
        return self.get(sub_id)  # type: ignore[return-value]

    def get(self, sub_id: str) -> dict[str, Any] | None:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM subscribers WHERE id = ?", (sub_id,)).fetchone()
        return _row_to_subscriber(row) if row else None

    def update_profile(self, sub_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
        updates = {k: v for k, v in changes.items() if k in PROFILE_FIELDS and v is not None}
        if not updates:
            return self.get(sub_id)
        for key in ("skills", "missing_skills"):
            if key in updates:
                updates[key] = json.dumps([str(s) for s in updates[key]][:60])
        if "language" in updates and updates["language"] not in {"en", "hi"}:
            updates.pop("language")
        updates["updated_at"] = now_iso()
        assignments = ", ".join(f"{key} = ?" for key in updates)
        with self._conn() as conn:
            cur = conn.execute(
                f"UPDATE subscribers SET {assignments} WHERE id = ?",  # keys are whitelisted above
                (*updates.values(), sub_id),
            )
            if cur.rowcount == 0:
                return None
        return self.get(sub_id)

    def delete(self, sub_id: str) -> bool:
        with self._conn() as conn:
            conn.execute("DELETE FROM notifications WHERE subscriber_id = ?", (sub_id,))
            cur = conn.execute("DELETE FROM subscribers WHERE id = ?", (sub_id,))
        return cur.rowcount > 0

    def due_for_digest(self, interval_hours: float) -> list[dict[str, Any]]:
        cutoff = datetime.now(UTC).timestamp() - interval_hours * 3600
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM subscribers WHERE active = 1 AND target_role IS NOT NULL"
            ).fetchall()
        due = []
        for row in rows:
            last = row["last_notified_at"]
            if not last or datetime.fromisoformat(last).timestamp() <= cutoff:
                due.append(_row_to_subscriber(row))
        return due

    def mark_notified(self, sub_id: str) -> None:
        with self._conn() as conn:
            conn.execute("UPDATE subscribers SET last_notified_at = ? WHERE id = ?", (now_iso(), sub_id))

    # ---------- notifications ----------
    def add_notification(
        self,
        *,
        subscriber_id: str,
        channel: str,
        subject: str,
        body_text: str,
        payload: dict[str, Any],
        status: str,
        error: str | None,
        trigger: str,
    ) -> dict[str, Any]:
        record = {
            "id": str(uuid4()),
            "subscriber_id": subscriber_id,
            "channel": channel,
            "subject": subject,
            "body_text": body_text,
            "payload": json.dumps(payload, ensure_ascii=False),
            "status": status,
            "error": error,
            "trigger": trigger,
            "created_at": now_iso(),
        }
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO notifications (id, subscriber_id, channel, subject, body_text, payload, status, error, trigger, created_at) "
                "VALUES (:id, :subscriber_id, :channel, :subject, :body_text, :payload, :status, :error, :trigger, :created_at)",
                record,
            )
        return {**record, "payload": payload}

    def list_notifications(self, sub_id: str, limit: int = 20) -> list[dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE subscriber_id = ? ORDER BY created_at DESC LIMIT ?",
                (sub_id, limit),
            ).fetchall()
        return [{**dict(row), "payload": json.loads(row["payload"] or "{}")} for row in rows]

    def count_notifications(self, sub_id: str) -> int:
        with self._conn() as conn:
            row = conn.execute("SELECT COUNT(*) AS n FROM notifications WHERE subscriber_id = ?", (sub_id,)).fetchone()
        return int(row["n"])


def _row_to_subscriber(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    data["skills"] = json.loads(data.get("skills") or "[]")
    data["missing_skills"] = json.loads(data.get("missing_skills") or "[]")
    data["active"] = bool(data.get("active"))
    return data


_store: SubscriberStore | None = None


def get_subscriber_store() -> SubscriberStore:
    global _store
    if _store is None:
        _store = SubscriberStore(settings.database_path)
    return _store


def reset_subscriber_store(path: str | None = None) -> SubscriberStore:
    """Used by tests to point the store at a fresh database."""
    global _store
    _store = SubscriberStore(path or settings.database_path)
    return _store
