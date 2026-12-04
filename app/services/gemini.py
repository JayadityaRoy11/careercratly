"""Thin async client for the Gemini REST API (no SDK dependency)."""

from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
RETRYABLE = {429, 500, 502, 503, 504}
EXTRA_FAST_MODELS = ("gemini-flash-lite-latest", "gemini-3.1-flash-lite")
FAST_TIMEOUT = 30.0


class GeminiUnavailable(Exception):
    """Raised when Gemini is not configured or every attempt failed."""


def _api_key() -> str:
    # Dashboards make it easy to paste a key with spaces, newlines or quotes.
    return settings.gemini_api_key.strip().strip("\"'").strip()


def gemini_enabled() -> bool:
    return bool(_api_key())


# Flips to True (for the process lifetime) once Google says this server's region is unsupported.
_use_proxy = False


async def _post(client: httpx.AsyncClient, model: str, body: dict[str, Any], timeout: float) -> httpx.Response:
    global _use_proxy
    headers = {"x-goog-api-key": _api_key()}
    if not _use_proxy:
        resp = await client.post(API_URL.format(model=model), headers=headers, json=body, timeout=timeout)
        if not (resp.status_code == 400 and "location is not supported" in resp.text and settings.gemini_proxy_url):
            return resp
        logger.warning("Gemini blocked this server's region; switching to relay %s", settings.gemini_proxy_url)
        _use_proxy = True
    return await client.post(settings.gemini_proxy_url, params={"model": model}, headers=headers, json=body, timeout=timeout)


async def generate(
    *,
    system: str,
    messages: list[dict[str, str]],
    json_mode: bool = False,
    temperature: float = 0.4,
) -> str:
    """messages: [{"role": "user"|"model", "text": "..."}]. Returns the model's text."""
    if not gemini_enabled():
        raise GeminiUnavailable("Gemini API key is not configured on the server (GEMINI_API_KEY).")

    body: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [
            {"role": "model" if m["role"] == "model" else "user", "parts": [{"text": m["text"]}]}
            for m in messages
            if m.get("text", "").strip()
        ],
        "generationConfig": {"temperature": temperature},
    }
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"

    # Free-tier capacity is bursty (503 "high demand"), so fail over quickly across
    # several fast models before trying the slower full model.
    models: list[str] = []
    for m in (settings.gemini_model, *EXTRA_FAST_MODELS, settings.gemini_fallback_model):
        if m and m not in models:
            models.append(m)

    last_error = "unknown error"
    async with httpx.AsyncClient() as client:
        for model in models:
            timeout = settings.gemini_timeout_seconds if model == settings.gemini_fallback_model else FAST_TIMEOUT
            for attempt in range(2):
                try:
                    resp = await _post(client, model, body, timeout)
                except httpx.HTTPError as exc:
                    last_error = f"{model}: {exc.__class__.__name__}"
                    break  # timeouts: move to the next model instead of waiting again
                if resp.status_code == 200:
                    text = _extract_text(resp.json())
                    if text:
                        return text
                    last_error = f"{model}: empty response"
                    break
                last_error = f"{model}: HTTP {resp.status_code}"
                logger.warning("Gemini call failed: %s %s", last_error, resp.text[:300])
                if resp.status_code in {400, 401, 403}:
                    # Key/config problems are the same for every model — stop and surface Google's reason.
                    try:
                        reason = resp.json().get("error", {}).get("message", "")
                    except ValueError:
                        reason = resp.text[:200]
                    raise GeminiUnavailable(f"Gemini rejected the request ({resp.status_code}): {reason[:200]}")
                if resp.status_code not in RETRYABLE:
                    break
                if attempt == 0:
                    await asyncio.sleep(0.8)
    raise GeminiUnavailable(f"Gemini is unavailable right now ({last_error}). Please retry in a moment.")


async def generate_json(*, system: str, prompt: str, temperature: float = 0.3) -> Any:
    raw = await generate(system=system, messages=[{"role": "user", "text": prompt}], json_mode=True, temperature=temperature)
    return parse_json(raw)


def parse_json(raw: str) -> Any:
    cleaned = raw.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, re.S)
    if fence:
        cleaned = fence.group(1)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = min((i for i in (cleaned.find("{"), cleaned.find("[")) if i >= 0), default=-1)
        if start >= 0:
            end = max(cleaned.rfind("}"), cleaned.rfind("]"))
            try:
                return json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError:
                pass
    raise GeminiUnavailable("Gemini returned an unreadable answer. Please retry.")


def _extract_text(payload: dict[str, Any]) -> str:
    try:
        parts = payload["candidates"][0]["content"]["parts"]
    except (KeyError, IndexError, TypeError):
        return ""
    return "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
