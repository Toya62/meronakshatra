#!/usr/bin/env python3
"""Seed local/dev test accounts for Nakshatra.

Creates four local test personas:
  guest       - no account. Just open the app in a private window (IP-keyed quota).
  free        - password account with tier "free".
  pro         - password account with tier "pro".
  astrologer  - password account with tier "pro" and role "astrologer".

Safety:
  * Test accounts use reserved *.nakshatra.test emails and random passwords.
  * Passwords are written ONLY to a git-ignored local file (default:
    data/test-accounts.local.json) with mode 0600. They are never printed and
    must never be committed.
  * Refuses to run when NAKSHATRA_ALLOW_TEST_SEED != "1" and the target looks
    like a production database (path outside data/ or /tmp, or a non-local
    DB URL).

Usage:
  NAKSHATRA_ALLOW_TEST_SEED=1 AUTH_DB_PATH=data/nakshatra.db \\
      .venv/bin/python scripts/seed_test_accounts.py

  AUTH_DB_PATH must match the backend's AUTH_DB_PATH so login works.
"""

from __future__ import annotations

import argparse
import json
import os
import tempfile
import secrets
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from nakshatra.auth_store import AuthStore, _hash_password  # noqa: E402

TEST_EMAIL_DOMAIN = "nakshatra.test"

# persona key -> (email local-part, display name, tier, role)
PERSONAS: tuple[tuple[str, str, str, str, str], ...] = (
    ("free", "free-test", "Free Test User", "free", "client"),
    ("pro", "pro-test", "Pro Test User", "pro", "client"),
    ("astrologer", "astrologer-test", "Astrologer Test User", "pro", "astrologer"),
)

GUEST_NOTE = (
    "guest: no account needed. Use a private browser window and do not sign in; "
    "guest AI quota is keyed by IP (FREE_GUEST_AI_DAILY_LIMIT)."
)


def _assert_safe_target(db_path: Path) -> None:
    if os.environ.get("NAKSHATRA_ALLOW_TEST_SEED") != "1":
        raise SystemExit(
            "Refusing to seed. Set NAKSHATRA_ALLOW_TEST_SEED=1 and point AUTH_DB_PATH "
            "at a local/dev database (never production)."
        )
    resolved = db_path.resolve()
    allowed_roots = [
        (ROOT / "data").resolve(),
        Path("/tmp").resolve(),
        Path(tempfile.gettempdir()).resolve(),
    ]
    if not any(resolved == r or r in resolved.parents for r in allowed_roots):
        raise SystemExit(
            f"Refusing to seed non-local database path: {resolved}. "
            "Use data/ or /tmp for local test accounts."
        )


def seed_accounts(
    store: AuthStore,
    db_path: Path,
    password: str | None = None,
    tenant_id: str = "default",
) -> list[dict[str, Any]]:
    """Create/update the local test personas and return credential records."""
    records: list[dict[str, Any]] = []
    with store._lock, store._connect() as conn:  # noqa: SLF001 - local seed script
        for persona, local_part, name, tier, role in PERSONAS:
            email = f"{local_part}@{TEST_EMAIL_DOMAIN}"
            pw = password or secrets.token_urlsafe(18)
            pw_hash = _hash_password(pw)
            row = conn.execute(
                "SELECT id FROM users WHERE tenant_id = ? AND email = ?",
                (tenant_id, email),
            ).fetchone()
            if row is None:
                conn.execute(
                    """
                    INSERT INTO users
                        (id, tenant_id, email, name, password_hash, provider, tier, role, created_at)
                    VALUES (?, ?, ?, ?, ?, 'password', ?, ?, datetime('now'))
                    """,
                    (
                        secrets.token_hex(16),
                        tenant_id,
                        email,
                        name,
                        pw_hash,
                        tier,
                        role,
                    ),
                )
            else:
                conn.execute(
                    """
                    UPDATE users
                    SET password_hash = ?, name = ?, tier = ?, role = ?, provider = 'password'
                    WHERE id = ? AND tenant_id = ?
                    """,
                    (pw_hash, name, tier, role, row["id"], tenant_id),
                )
            records.append(
                {
                    "persona": persona,
                    "email": email,
                    "password": pw,
                    "tier": tier,
                    "role": role,
                    "note": GUEST_NOTE if persona == "free" else "",
                }
            )
    return records


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--db",
        default=os.environ.get("AUTH_DB_PATH", "data/nakshatra.db"),
        help="Path to the backend auth SQLite database (default: AUTH_DB_PATH).",
    )
    parser.add_argument(
        "--out",
        default="data/test-accounts.local.json",
        help="Git-ignored file to write test credentials to.",
    )
    args = parser.parse_args(argv)

    db_path = Path(args.db)
    out_path = Path(args.out)
    _assert_safe_target(db_path)
    if out_path.resolve().is_relative_to(ROOT) and out_path.suffix != ".json":
        raise SystemExit("Output file must be JSON.")
    if not out_path.name.endswith(".local.json"):
        raise SystemExit("Output file name must end with .local.json (git-ignored).")

    store = AuthStore(db_path)
    records = seed_accounts(store, db_path)
    payload: dict[str, Any] = {
        "warning": "LOCAL/DEV TEST ACCOUNTS ONLY. Never commit this file or use in production.",
        "db_path": str(db_path),
        "guest": GUEST_NOTE,
        "accounts": records,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    try:
        os.chmod(out_path, 0o600)
    except OSError:
        pass

    print(f"Seeded {len(records)} local/dev accounts in {db_path}")
    for r in records:
        print(f"  {r['persona']:<10} {r['email']}  tier={r['tier']} role={r['role']}")
    print("  guest      no account (private window, not signed in)")
    print(f"Credentials written to {out_path} (git-ignored, not printed).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
