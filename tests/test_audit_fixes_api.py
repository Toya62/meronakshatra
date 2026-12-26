"""Regression tests for the 2026-12-26 audit fixes in nakshatra/api.py.

Covers input validation, AI quota and RAG-key guards on proactive routes,
fail-closed ingestion, token revocation, feedback ownership, saved-chart
limits, and request size bounds.
"""

from __future__ import annotations

import hashlib
import inspect
import time
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import nakshatra.api as api
from nakshatra.ai.synthesize import Answer

BIRTH: dict[str, Any] = {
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
GROOM: dict[str, Any] = {**BIRTH, "year": 1994, "month": 8, "day": 20}
QUERY_BIRTH: dict[str, Any] = {
    "year": BIRTH["year"],
    "month": BIRTH["month"],
    "day": BIRTH["day"],
    "hour": BIRTH["hour"],
    "minute": BIRTH["minute"],
    "latitude": BIRTH["latitude"],
    "longitude": BIRTH["longitude"],
    "timezone": BIRTH["timezone"],
}


@pytest.fixture()
def isolated_store(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "audit_api.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    return store


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_get_chart_invalid_calendar_date_returns_422():
    client = TestClient(api.app)
    resp = client.get("/chart", params={**QUERY_BIRTH, "month": 2, "day": 31})
    assert resp.status_code == 422
    assert "date" in resp.text.lower()


def test_get_chart_invalid_timezone_returns_422():
    client = TestClient(api.app)
    resp = client.get("/chart", params={**QUERY_BIRTH, "timezone": "Mars/Olympus"})
    assert resp.status_code == 422
    assert "timezone" in resp.text.lower()


def test_muhurtha_finder_rejects_invalid_start_date(isolated_store, monkeypatch):
    monkeypatch.setenv("FREE_GUEST_AI_DAILY_LIMIT", "10")
    monkeypatch.delenv("RAG_API_KEY", raising=False)
    client = TestClient(api.app)

    for bad_date in ("not-a-date", "2026-02-31", "10/12/2026"):
        resp = client.post(
            "/ai/muhurtha-finder",
            json={
                "event_type": "business start",
                "start_date": bad_date,
                "days": 1,
                "birth": BIRTH,
            },
        )
        assert resp.status_code == 422, resp.text
        assert "start_date" in resp.text


def test_rag_ingest_fails_closed_without_admin_key_or_dev_env(monkeypatch, tmp_path):
    monkeypatch.delenv("ADMIN_API_KEY", raising=False)
    monkeypatch.delenv("NAKSHATRA_ADMIN_KEY", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    client = TestClient(api.app)
    payload = {
        "corpus_dir": str(tmp_path / "missing-corpus"),
        "index_dir": str(tmp_path / "index"),
    }

    blocked = client.post("/rag/ingest", json=payload)
    assert blocked.status_code == 403

    # Gate passes only in an explicit test/dev environment; the missing corpus
    # then fails later with a normal 400.
    monkeypatch.setenv("ENVIRONMENT", "test")
    allowed = client.post("/rag/ingest", json=payload)
    assert allowed.status_code == 400


def test_rag_ingest_requires_matching_admin_key(monkeypatch, tmp_path):
    monkeypatch.setenv("ADMIN_API_KEY", "s3cret-admin-key")
    monkeypatch.delenv("NAKSHATRA_ADMIN_KEY", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    client = TestClient(api.app)
    payload = {
        "corpus_dir": str(tmp_path / "missing-corpus"),
        "index_dir": str(tmp_path / "index"),
    }

    assert client.post("/rag/ingest", json=payload).status_code == 401
    assert (
        client.post("/rag/ingest", json=payload, headers={"X-Admin-Key": "wrong"}).status_code
        == 401
    )
    accepted = client.post(
        "/rag/ingest", json=payload, headers={"X-Admin-Key": "s3cret-admin-key"}
    )
    assert accepted.status_code == 400


def test_password_reset_revokes_existing_tokens(isolated_store):
    client = TestClient(api.app)
    reg = client.post(
        "/auth/register",
        json={"email": "revoke@example.com", "password": "oldpassword1", "name": "R"},
    )
    assert reg.status_code == 201
    old_token = reg.json()["access_token"]

    user = isolated_store.find_user_by_email("revoke@example.com")
    assert user is not None
    reset_token = "single-use-reset-token"
    isolated_store.create_password_reset(
        user.id,
        hashlib.sha256(reset_token.encode("utf-8")).hexdigest(),
        time.time() + 1800,
    )
    reset = client.post(
        "/auth/password/reset",
        json={"token": reset_token, "new_password": "newpassword2"},
    )
    assert reset.status_code == 200

    old_me = client.get("/auth/me", headers=_auth_headers(old_token))
    assert old_me.status_code == 200
    assert old_me.json()["user"] is None

    # Tokens issued after the reset (from the next second on) work again.
    time.sleep(1.05)
    login = client.post(
        "/auth/login",
        json={"email": "revoke@example.com", "password": "newpassword2"},
    )
    assert login.status_code == 200
    new_me = client.get("/auth/me", headers=_auth_headers(login.json()["access_token"]))
    assert new_me.status_code == 200
    assert new_me.json()["user"]["email"] == "revoke@example.com"


def test_google_link_clears_password_and_revokes_old_token(isolated_store, monkeypatch):
    client = TestClient(api.app)
    reg = client.post(
        "/auth/register",
        json={"email": "victim@example.com", "password": "attacker-pass1", "name": "V"},
    )
    assert reg.status_code == 201
    old_token = reg.json()["access_token"]

    monkeypatch.setattr(
        api,
        "verify_google_id_token",
        lambda _token: {
            "sub": "google-sub-1",
            "email": "victim@example.com",
            "name": "Victim",
        },
    )
    linked = client.post("/auth/google", json={"id_token": "fake-token"})
    assert linked.status_code == 200
    assert linked.json()["user"]["provider"] == "google"
    assert linked.json()["user"]["id"] == reg.json()["user"]["id"]

    old_login = client.post(
        "/auth/login",
        json={"email": "victim@example.com", "password": "attacker-pass1"},
    )
    assert old_login.status_code == 401
    old_me = client.get("/auth/me", headers=_auth_headers(old_token))
    assert old_me.status_code == 200
    assert old_me.json()["user"] is None


def test_google_link_to_a_different_google_account_returns_409(isolated_store, monkeypatch):
    client = TestClient(api.app)
    monkeypatch.setattr(
        api,
        "verify_google_id_token",
        lambda _token: {"sub": "google-sub-1", "email": "linked@example.com", "name": "L"},
    )
    first = client.post("/auth/google", json={"id_token": "fake-token"})
    assert first.status_code == 200

    monkeypatch.setattr(
        api,
        "verify_google_id_token",
        lambda _token: {"sub": "google-sub-2", "email": "linked@example.com", "name": "L"},
    )
    second = client.post("/auth/google", json={"id_token": "fake-token"})
    assert second.status_code == 409


@pytest.mark.parametrize(
    "handler",
    [
        api.ai_proactive_alerts,
        api.ai_alerts_acknowledge,
        api.ai_remedy_plan,
        api.ai_remedy_plan_saved,
        api.ai_muhurtha_finder,
        api.ai_compatibility_explain,
    ],
)
def test_proactive_handlers_run_in_threadpool(handler):
    # Blocking Swiss Ephemeris and LLM calls must not run on the event loop.
    assert not inspect.iscoroutinefunction(handler)


def test_ai_proactive_llm_routes_consume_quota(isolated_store, monkeypatch):
    monkeypatch.setenv("FREE_GUEST_AI_DAILY_LIMIT", "0")
    monkeypatch.delenv("RAG_API_KEY", raising=False)
    client = TestClient(api.app)

    remedy = client.post("/ai/remedy-plan", json={"birth": BIRTH})
    assert remedy.status_code == 429

    muhurtha = client.post(
        "/ai/muhurtha-finder",
        json={"event_type": "business start", "start_date": "2026-12-10", "days": 1, "birth": BIRTH},
    )
    assert muhurtha.status_code == 429

    compat = client.post("/ai/compatibility-explain", json={"bride": BIRTH, "groom": GROOM})
    assert compat.status_code == 429


def test_ai_proactive_llm_routes_enforce_rag_key_gate(isolated_store, monkeypatch):
    monkeypatch.setenv("RAG_API_KEY", "rag-secret")
    monkeypatch.setenv("FREE_GUEST_AI_DAILY_LIMIT", "10")
    client = TestClient(api.app)

    remedy = client.post("/ai/remedy-plan", json={"birth": BIRTH})
    assert remedy.status_code == 401

    muhurtha = client.post(
        "/ai/muhurtha-finder",
        json={"event_type": "business start", "start_date": "2026-12-10", "days": 1, "birth": BIRTH},
    )
    assert muhurtha.status_code == 401

    compat = client.post("/ai/compatibility-explain", json={"bride": BIRTH, "groom": GROOM})
    assert compat.status_code == 401


def test_free_account_ip_daily_cap_blocks_account_farming(isolated_store, monkeypatch):
    monkeypatch.setenv("FREE_USER_AI_DAILY_LIMIT", "100")
    monkeypatch.setenv("FREE_USER_IP_DAILY_LIMIT", "1")
    monkeypatch.delenv("RAG_API_KEY", raising=False)

    class _StubService:
        def ask(self, *_args: Any, **_kwargs: Any):
            return (
                Answer(question="q", answer="Sun in 10th [1].", citations=[], model="stub"),
                [],
            )

        def retrieval_mode(self, *_args: Any, **_kwargs: Any) -> str:
            return "bm25-only"

    monkeypatch.setattr(api, "_rag_service", _StubService())
    client = TestClient(api.app)

    reg_a = client.post(
        "/auth/register",
        json={"email": "farm-a@example.com", "password": "password123", "name": "A"},
    )
    reg_b = client.post(
        "/auth/register",
        json={"email": "farm-b@example.com", "password": "password123", "name": "B"},
    )
    assert reg_a.status_code == 201 and reg_b.status_code == 201

    first = client.post(
        "/rag/ask",
        json={"question": "Career?"},
        headers=_auth_headers(reg_a.json()["access_token"]),
    )
    assert first.status_code == 200

    second = client.post(
        "/rag/ask",
        json={"question": "Career?"},
        headers=_auth_headers(reg_b.json()["access_token"]),
    )
    assert second.status_code == 429
    assert "network" in second.json()["detail"].lower()


def test_feedback_ownership_is_enforced(isolated_store):
    client = TestClient(api.app)
    reg_a = client.post(
        "/auth/register",
        json={"email": "fb-a@example.com", "password": "password123", "name": "A"},
    )
    reg_b = client.post(
        "/auth/register",
        json={"email": "fb-b@example.com", "password": "password123", "name": "B"},
    )
    headers_a = _auth_headers(reg_a.json()["access_token"])
    headers_b = _auth_headers(reg_b.json()["access_token"])

    created = client.post(
        "/feedback", headers=headers_a, json={"message_id": "owned-msg-1", "rating": "up"}
    )
    assert created.status_code == 201

    overwrite = client.post(
        "/feedback", headers=headers_b, json={"message_id": "owned-msg-1", "rating": "down"}
    )
    assert overwrite.status_code == 403

    guest_delete = client.delete("/feedback/owned-msg-1")
    assert guest_delete.status_code == 403

    other_delete = client.delete("/feedback/owned-msg-1", headers=headers_b)
    assert other_delete.status_code == 403

    own_delete = client.delete("/feedback/owned-msg-1", headers=headers_a)
    assert own_delete.status_code == 200
    assert own_delete.json()["success"] is True


def test_saved_chart_limits_return_400(isolated_store, monkeypatch):
    client = TestClient(api.app)
    reg = client.post(
        "/auth/register",
        json={"email": "charts-limit@example.com", "password": "password123", "name": "C"},
    )
    headers = _auth_headers(reg.json()["access_token"])
    small_birth = {
        "year": 1992,
        "month": 7,
        "day": 15,
        "hour": 10,
        "minute": 30,
        "latitude": 27.71,
        "longitude": 85.32,
        "timezone": "Asia/Kathmandu",
    }

    oversized = client.post(
        "/auth/charts",
        headers=headers,
        json={"label": "big", "birth": {**small_birth, "place_name": "x" * 20000}},
    )
    assert oversized.status_code == 400

    monkeypatch.setattr("nakshatra.auth_store._MAX_SAVED_CHARTS_PER_USER", 1)
    first = client.post(
        "/auth/charts", headers=headers, json={"label": "one", "birth": small_birth}
    )
    assert first.status_code == 201
    second = client.post(
        "/auth/charts", headers=headers, json={"label": "two", "birth": small_birth}
    )
    assert second.status_code == 400


def test_rag_request_bounds_are_enforced():
    too_long_question = "x" * (api._MAX_AI_QUESTION_CHARS + 1)
    with pytest.raises(ValidationError):
        api.RAGAskRequest(question=too_long_question)
    with pytest.raises(ValidationError):
        api.RAGAskRequest(
            question="Q", session_id="s" * (api._MAX_SESSION_ID_CHARS + 1)
        )
    with pytest.raises(ValidationError):
        api.RAGAskRequest(
            question="Q",
            chat_history=[
                api.ChatMessage(role="user", content="hi")
                for _ in range(api._MAX_CHAT_HISTORY_MESSAGES + 1)
            ],
        )
    with pytest.raises(ValidationError):
        api.ChatMessage(role="user", content="x" * (api._MAX_AI_QUESTION_CHARS + 1))
    with pytest.raises(ValidationError):
        api.RAGAskRequest(
            question="Q",
            birth_context={"blob": "x" * (api._MAX_BIRTH_CONTEXT_BYTES + 1)},
        )


def test_proactive_request_bounds_are_enforced():
    chart = api.ChartRequest(**BIRTH)
    with pytest.raises(ValidationError):
        api.ProactiveAlertsRequest(
            birth=chart, session_id="s" * (api._MAX_SESSION_ID_CHARS + 1)
        )
    with pytest.raises(ValidationError):
        api.RemedyPlanRequest(
            birth=chart, session_id="s" * (api._MAX_SESSION_ID_CHARS + 1)
        )
    with pytest.raises(ValidationError):
        api.AlertsAcknowledgeRequest(session_id="s", snapshot={"blob": "x" * 5000})
    with pytest.raises(ValidationError):
        api.AlertsAcknowledgeRequest(
            session_id="s" * (api._MAX_SESSION_ID_CHARS + 1), snapshot={}
        )
    with pytest.raises(ValidationError):
        api.MuhurthaFinderRequest(
            event_type="business", start_date="not-a-date", days=1, birth=chart
        )
    with pytest.raises(ValidationError):
        api.MuhurthaFinderRequest(
            event_type="e" * 101, start_date="2026-12-10", days=1, birth=chart
        )
