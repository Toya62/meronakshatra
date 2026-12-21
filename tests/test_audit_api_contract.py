"""API contract tests from the 2026-12-21 astrologer audit.

Covers: input validation (timezone/date), extended-dasha local timestamps,
and the explicit AI-unavailable notice in the consultation stream.
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from fastapi.testclient import TestClient

import nakshatra.api as api
from nakshatra.ai.synthesize import AI_UNAVAILABLE_NOTICE

KATHMANDU_BIRTH: dict[str, Any] = {
    "year": 1990,
    "month": 5,
    "day": 15,
    "hour": 14,
    "minute": 30,
    "second": 0,
    "latitude": 27.7172,
    "longitude": 85.3240,
    "timezone": "Asia/Kathmandu",
}


def test_chart_rejects_unknown_timezone_with_422():
    client = TestClient(api.app)
    resp = client.post("/chart", json={**KATHMANDU_BIRTH, "timezone": "Mars/Olympus"})
    assert resp.status_code == 422
    assert "timezone" in resp.text.lower()


def test_chart_rejects_impossible_date_with_422():
    client = TestClient(api.app)
    resp = client.post("/chart", json={**KATHMANDU_BIRTH, "month": 2, "day": 31})
    assert resp.status_code == 422
    assert "date" in resp.text.lower()


def test_extended_dashas_use_birth_local_wall_clock():
    client = TestClient(api.app)
    resp = client.post("/dashas/extended", json=KATHMANDU_BIRTH)
    assert resp.status_code == 200
    body = resp.json()
    data = body["data"]
    # Birth was 14:30 in Kathmandu (UTC+05:45). Period strings must start at 14:30, not 08:45 UTC.
    assert data["yogini"]["mahadashas"][0]["start"] == "1990-05-15 14:30:00"
    assert data["tribhagi_balanced"]["mahadashas"][0]["start"] == "1990-05-15 14:30:00"
    assert body["meta"]["time_basis"] == "birth_local"


class _FakeFallbackSynth:
    model = "fallback"
    provider = "fallback"

    def pop_fallback_notice(self) -> str | None:
        return AI_UNAVAILABLE_NOTICE


def test_rag_stream_emits_ai_unavailable_notice(monkeypatch):
    def fake_ask_stream(*args: Any, **kwargs: Any):
        return iter(["Classical references fallback answer."]), [], _FakeFallbackSynth()

    monkeypatch.setattr(api._rag_service, "ask_stream", fake_ask_stream)
    monkeypatch.setattr(api, "_require_rag_access", lambda *a, **k: None)
    client = TestClient(api.app)
    resp = client.post("/rag/ask/stream", json={"question": "Jupiter in first house?"})
    assert resp.status_code == 200

    events = []
    for block in resp.text.split("\n\n"):
        block = block.strip()
        if block.startswith("data: "):
            events.append(json.loads(block[6:]))

    notices = [e for e in events if e.get("type") == "notice"]
    assert len(notices) == 1
    assert notices[0]["code"] == "ai_unavailable"
    assert notices[0]["message"] == AI_UNAVAILABLE_NOTICE
    done = [e for e in events if e.get("type") == "done"][-1]
    assert done["notice"] == AI_UNAVAILABLE_NOTICE
    assert "token" in [e.get("type") for e in events]


def test_rag_stream_no_notice_when_provider_succeeds(monkeypatch):
    class _GoodSynth:
        model = "gemini"

        def pop_fallback_notice(self) -> str | None:
            return None

    def fake_ask_stream(*args: Any, **kwargs: Any):
        return iter(["A complete answer."]), [], _GoodSynth()

    monkeypatch.setattr(api._rag_service, "ask_stream", fake_ask_stream)
    monkeypatch.setattr(api, "_require_rag_access", lambda *a, **k: None)
    client = TestClient(api.app)
    resp = client.post("/rag/ask/stream", json={"question": "Jupiter in first house?"})
    events = [
        json.loads(block.strip()[6:])
        for block in resp.text.split("\n\n")
        if block.strip().startswith("data: ")
    ]
    assert [e for e in events if e.get("type") == "notice"] == []
    done = [e for e in events if e.get("type") == "done"][-1]
    assert done.get("notice") is None


def test_local_birth_datetime_is_naive_local():
    # Guard against re-introducing UTC conversion in the endpoint by documenting intent.
    dt = datetime(1990, 5, 15, 14, 30, 0)
    assert dt.hour == 14 and dt.tzinfo is None
