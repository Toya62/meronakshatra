"""Integration tests for admin endpoints and consultation feedback."""

from __future__ import annotations

from fastapi.testclient import TestClient

from nakshatra.api import app


def _setup(tmp_path, monkeypatch, admin_key: str | None = "test-admin-key"):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "admin.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    if admin_key is None:
        monkeypatch.delenv("ADMIN_API_KEY", raising=False)
        monkeypatch.delenv("NAKSHATRA_ADMIN_KEY", raising=False)
    else:
        monkeypatch.setenv("ADMIN_API_KEY", admin_key)
    client = TestClient(app)
    reg = client.post(
        "/auth/register",
        json={"email": "seeker@example.com", "password": "password123", "name": "Seeker"},
    )
    assert reg.status_code == 201
    return client, str(reg.json()["access_token"]), str(reg.json()["user"]["id"]), store


def test_admin_requires_configured_key(tmp_path, monkeypatch):
    client, _token, _uid, _store = _setup(tmp_path, monkeypatch, admin_key=None)
    res = client.get("/admin/overview")
    assert res.status_code == 503
    res = client.get("/admin/users", headers={"X-Admin-Key": "anything"})
    assert res.status_code == 503


def test_admin_rejects_wrong_key(tmp_path, monkeypatch):
    client, _token, _uid, _store = _setup(tmp_path, monkeypatch)
    assert client.get("/admin/overview").status_code == 401
    assert client.get("/admin/users", headers={"X-Admin-Key": "wrong"}).status_code == 401


def test_admin_lists_users_and_changes_tier_and_role(tmp_path, monkeypatch):
    client, _token, user_id, _store = _setup(tmp_path, monkeypatch)
    headers = {"X-Admin-Key": "test-admin-key"}

    overview = client.get("/admin/overview", headers=headers)
    assert overview.status_code == 200
    assert overview.json() == {
        "users_total": 1,
        "users_free": 1,
        "users_pro": 0,
        "ai_calls_today": 0,
        "feedback": {"up": 0, "down": 0},
    }

    listed = client.get("/admin/users", headers=headers)
    assert listed.status_code == 200
    users = listed.json()["users"]
    assert len(users) == 1
    assert users[0]["email"] == "seeker@example.com"
    assert users[0]["tier"] == "free"
    assert users[0]["used_today"] == 0

    upgraded = client.post(
        f"/admin/users/{user_id}/tier",
        headers=headers,
        json={"tier": "pro", "tenant_id": "default"},
    )
    assert upgraded.status_code == 200
    assert upgraded.json()["user"]["tier"] == "pro"
    assert client.get("/admin/overview", headers=headers).json()["users_pro"] == 1

    demoted = client.post(
        f"/admin/users/{user_id}/tier",
        headers=headers,
        json={"tier": "free", "tenant_id": "default"},
    )
    assert demoted.status_code == 200
    assert demoted.json()["user"]["tier"] == "free"

    role = client.post(
        f"/admin/users/{user_id}/role",
        headers=headers,
        json={"role": "astrologer", "tenant_id": "default"},
    )
    assert role.status_code == 200
    assert role.json()["user"]["role"] == "astrologer"

    missing = client.post(
        "/admin/users/does-not-exist/tier",
        headers=headers,
        json={"tier": "pro", "tenant_id": "default"},
    )
    assert missing.status_code == 404


def test_feedback_upsert_toggle_and_admin_listing(tmp_path, monkeypatch):
    client, token, _uid, _store = _setup(tmp_path, monkeypatch)
    admin_headers = {"X-Admin-Key": "test-admin-key"}
    auth_headers = {"Authorization": f"Bearer {token}"}

    # Guests can send feedback too.
    first = client.post(
        "/feedback",
        json={"message_id": "guest-msg-1", "rating": "down", "model": "gemini/test"},
    )
    assert first.status_code == 201

    # Clicking the same thumb again removes the rating.
    removed = client.delete("/feedback/guest-msg-1")
    assert removed.status_code == 200
    assert removed.json()["success"] is True

    # A signed-in user's rating is linked to the account and upserts by message id.
    res = client.post(
        "/feedback",
        headers=auth_headers,
        json={"message_id": "user-msg-1", "rating": "up", "model": "gemini/test"},
    )
    assert res.status_code == 201
    res = client.post(
        "/feedback",
        headers=auth_headers,
        json={"message_id": "user-msg-1", "rating": "down", "model": "gemini/test"},
    )
    assert res.status_code == 201

    listed = client.get("/admin/feedback", headers=admin_headers)
    assert listed.status_code == 200
    body = listed.json()
    assert body["counts"] == {"up": 0, "down": 1}
    assert len(body["feedback"]) == 1
    item = body["feedback"][0]
    assert item["message_id"] == "user-msg-1"
    assert item["rating"] == "down"
    assert item["user_email"] == "seeker@example.com"
    assert item["model"] == "gemini/test"

    bad = client.post("/feedback", json={"message_id": "m2", "rating": "meh"})
    assert bad.status_code == 422
