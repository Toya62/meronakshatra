"""Local/dev test-account seeding and role tests (audit 2026-12-21)."""

from __future__ import annotations

import importlib.util
import json
import sqlite3
from pathlib import Path

from nakshatra.auth_store import AuthStore

ROOT = Path(__file__).resolve().parents[1]


def _load_seed_module():
    spec = importlib.util.spec_from_file_location(
        "seed_test_accounts", ROOT / "scripts" / "seed_test_accounts.py"
    )
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_role_defaults_to_client_and_can_be_set(tmp_path):
    store = AuthStore(tmp_path / "auth.db")
    user = store.create_user("Client@Example.test", "password123", name="Client")
    assert user.role == "client"
    assert user.tier == "free"

    store.set_user_role(user.id, "astrologer")
    updated = store.get_user(user.id)
    assert updated is not None
    assert updated.role == "astrologer"

    store.set_user_tier(user.id, "pro")
    upgraded = store.get_user(user.id)
    assert upgraded is not None
    assert upgraded.tier == "pro" and upgraded.role == "astrologer"


def test_legacy_database_gets_role_column_migration(tmp_path):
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
    assert user.role == "client"


def test_seed_accounts_create_all_local_personas(tmp_path, monkeypatch):
    mod = _load_seed_module()
    db = tmp_path / "seed.db"
    monkeypatch.setenv("NAKSHATRA_ALLOW_TEST_SEED", "1")
    out = tmp_path / "test-accounts.local.json"
    rc = mod.main(["--db", str(db), "--out", str(out)])
    assert rc == 0

    payload = json.loads(out.read_text(encoding="utf-8"))
    accounts = {a["persona"]: a for a in payload["accounts"]}
    assert set(accounts) == {"free", "pro", "astrologer"}
    assert accounts["free"]["tier"] == "free" and accounts["free"]["role"] == "client"
    assert accounts["pro"]["tier"] == "pro" and accounts["pro"]["role"] == "client"
    assert accounts["astrologer"]["tier"] == "pro"
    assert accounts["astrologer"]["role"] == "astrologer"
    assert payload["guest"].startswith("guest:")

    store = AuthStore(db)
    for persona, account in accounts.items():
        authed = store.authenticate_password(account["email"], account["password"])
        assert authed is not None, persona
        assert authed.role == account["role"]
        assert authed.tier == account["tier"]


def test_seed_refuses_without_explicit_local_flag(tmp_path, monkeypatch):
    mod = _load_seed_module()
    monkeypatch.delenv("NAKSHATRA_ALLOW_TEST_SEED", raising=False)
    try:
        mod.main(["--db", str(tmp_path / "no.db"), "--out", str(tmp_path / "x.local.json")])
    except SystemExit as exc:
        assert "Refusing to seed" in str(exc)
    else:  # pragma: no cover
        raise AssertionError("seed script must refuse when the local flag is missing")
