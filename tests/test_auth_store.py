"""Tests for tenant-scoped SQLite AuthStore, password hashing, Google upsert, and atomic AI quotas."""

from __future__ import annotations

import sqlite3
import time

import pytest

from nakshatra.auth_store import AuthStore


def test_tenant_scoped_users_and_password_auth(tmp_path):
    store = AuthStore(tmp_path / "test.db")
    ua = store.create_user("same@example.com", "pass-12345", name="Aarav", tenant_id="tenant-a")
    ub = store.create_user("same@example.com", "pass-67890", name="Bina", tenant_id="tenant-b")

    assert ua.id != ub.id
    assert ua.tier == "free"
    assert store.authenticate_password("same@example.com", "pass-12345", tenant_id="tenant-a").id == ua.id
    assert store.authenticate_password("same@example.com", "wrong-pass", tenant_id="tenant-a") is None
    assert store.authenticate_password("same@example.com", "pass-12345", tenant_id="tenant-b") is None
    assert store.get_user(ua.id, tenant_id="tenant-b") is None

    with pytest.raises(ValueError, match="already exists"):
        store.create_user("same@example.com", "another-pass", tenant_id="tenant-a")


def test_google_user_upsert_and_tier_upgrade(tmp_path):
    store = AuthStore(tmp_path / "test.db")
    u1 = store.upsert_google_user("g@example.com", "Gita", "google-sub-1", tenant_id="default")
    u2 = store.upsert_google_user("g@example.com", "Gita Devi", "google-sub-1", tenant_id="default")
    assert u1.id == u2.id
    assert u2.name == "Gita Devi"
    assert u2.provider == "google"

    store.set_user_tier(u1.id, "pro", tenant_id="default", stripe_customer_id="cus_123")
    upgraded = store.get_user(u1.id, tenant_id="default")
    assert upgraded is not None
    assert upgraded.tier == "pro"


def test_atomic_daily_ai_quota_by_tier(tmp_path, monkeypatch):
    monkeypatch.setenv("FREE_USER_AI_DAILY_LIMIT", "3")
    monkeypatch.setenv("FREE_GUEST_AI_DAILY_LIMIT", "2")
    store = AuthStore(tmp_path / "test.db")

    for i in range(3):
        ok, status = store.consume_ai_quota("default:user:u1", "free")
        assert ok is True
        assert status.used_today == i + 1
        assert status.remaining == 3 - (i + 1)

    ok_over, status_over = store.consume_ai_quota("default:user:u1", "free")
    assert ok_over is False
    assert status_over.remaining == 0

    # Guest limit is separate and defaults to 2
    ok_g1, _ = store.consume_ai_quota("default:guest:1.2.3.4", "guest")
    ok_g2, _ = store.consume_ai_quota("default:guest:1.2.3.4", "guest")
    ok_g3, g_status = store.consume_ai_quota("default:guest:1.2.3.4", "guest")
    assert (ok_g1, ok_g2, ok_g3) == (True, True, False)
    assert g_status.daily_limit == 2


def test_saved_charts_crud_and_isolation(tmp_path):
    store = AuthStore(tmp_path / "charts.db")
    u1 = store.create_user("u1@example.com", "password123", tenant_id="default")
    u2 = store.create_user("u2@example.com", "password123", tenant_id="default")

    birth = {
        "year": 1992, "month": 7, "day": 15, "hour": 10, "minute": 30,
        "latitude": 27.7172, "longitude": 85.324, "timezone": "Asia/Kathmandu",
        "place_name": "Kathmandu",
    }
    saved = store.save_chart(u1.id, "My Chart", birth, tenant_id="default")
    assert saved.label == "My Chart"
    assert len(store.list_saved_charts(u1.id, tenant_id="default")) == 1
    assert store.list_saved_charts(u2.id, tenant_id="default") == []

    # User 2 cannot delete User 1's chart
    assert store.delete_chart(u2.id, saved.id, tenant_id="default") is False
    assert store.delete_chart(u1.id, saved.id, tenant_id="default") is True
    assert store.list_saved_charts(u1.id, tenant_id="default") == []


def test_saved_chart_size_and_count_limits(tmp_path, monkeypatch):
    store = AuthStore(tmp_path / "limits.db")
    user = store.create_user("limits@example.com", "password123")
    birth = {"year": 1992, "month": 7, "day": 15, "timezone": "UTC"}

    with pytest.raises(ValueError, match="too large"):
        store.save_chart(user.id, "big", {**birth, "place_name": "x" * 20000})

    monkeypatch.setattr("nakshatra.auth_store._MAX_SAVED_CHARTS_PER_USER", 2)
    store.save_chart(user.id, "one", birth)
    store.save_chart(user.id, "two", birth)
    with pytest.raises(ValueError, match="limit"):
        store.save_chart(user.id, "three", birth)


def test_google_link_clears_password_and_revokes_old_sessions(tmp_path):
    store = AuthStore(tmp_path / "link.db")
    user = store.create_user("victim@example.com", "attacker-pass1")
    assert store.authenticate_password("victim@example.com", "attacker-pass1") is not None

    linked = store.upsert_google_user("victim@example.com", "Victim", "google-sub-1")
    assert linked.id == user.id
    assert linked.provider == "google"
    assert store.authenticate_password("victim@example.com", "attacker-pass1") is None
    assert linked.tokens_valid_after > 0
    assert "tokens_valid_after" not in linked.model_dump()

    # A normal repeat Google sign-in does not revoke sessions again.
    again = store.upsert_google_user("victim@example.com", "Victim", "google-sub-1")
    assert again.tokens_valid_after == linked.tokens_valid_after


def test_google_link_rejects_a_different_google_account(tmp_path):
    store = AuthStore(tmp_path / "link2.db")
    store.upsert_google_user("linked@example.com", "Linked", "google-sub-1")
    with pytest.raises(ValueError, match="different Google account"):
        store.upsert_google_user("linked@example.com", "Linked", "google-sub-2")


def test_password_reset_sets_tokens_valid_after(tmp_path):
    store = AuthStore(tmp_path / "reset.db")
    user = store.create_user("reset@example.com", "oldpassword1")
    assert user.tokens_valid_after == 0.0
    store.create_password_reset(user.id, "token-hash-1", time.time() + 1800)
    time.sleep(0.01)
    assert store.consume_password_reset("token-hash-1", "newpassword2") is True
    updated = store.get_user(user.id)
    assert updated is not None
    assert updated.tokens_valid_after > 0


def test_consume_ai_quota_accepts_a_limit_override(tmp_path):
    store = AuthStore(tmp_path / "quota.db")
    for _ in range(2):
        ok, _status = store.consume_ai_quota("default:free-ip:1.2.3.4", "free", limit=2)
        assert ok is True
    ok, status = store.consume_ai_quota("default:free-ip:1.2.3.4", "free", limit=2)
    assert ok is False
    assert status.daily_limit == 2


def test_feedback_owner_lookup(tmp_path):
    store = AuthStore(tmp_path / "feedback.db")
    assert store.get_feedback_owner("msg-1") == (False, None)
    store.upsert_feedback("msg-1", "up", user_id="user-1")
    assert store.get_feedback_owner("msg-1") == (True, "user-1")


def test_legacy_database_gets_tokens_valid_after_column(tmp_path):
    db = tmp_path / "legacy.db"
    conn = sqlite3.connect(db)
    conn.executescript(
        """
        CREATE TABLE users (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            email TEXT NOT NULL,
            name TEXT NOT NULL DEFAULT '',
            password_hash TEXT,
            google_sub TEXT,
            provider TEXT NOT NULL DEFAULT 'password',
            tier TEXT NOT NULL DEFAULT 'free',
            role TEXT NOT NULL DEFAULT 'client',
            stripe_customer_id TEXT,
            created_at TEXT NOT NULL,
            UNIQUE(tenant_id, email)
        );
        """
    )
    conn.commit()
    conn.close()

    store = AuthStore(db)
    user = store.create_user("legacy@example.test", "password123")
    assert user.tokens_valid_after == 0.0
