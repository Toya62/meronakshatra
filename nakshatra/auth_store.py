"""Tenant-scoped SQLite store for users, Google OAuth links, tiers, and AI quotas."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, Field

_MAX_SAVED_CHARTS_PER_USER = 50
_MAX_SAVED_CHART_JSON_BYTES = 16384

TierType = Literal["free", "pro"]
UsageTierType = Literal["guest", "free", "pro"]
ProviderType = Literal["password", "google"]
RoleType = Literal["client", "astrologer"]


def _hash_password(password: str, salt: bytes | None = None) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters.")
    raw_salt = salt if salt is not None else os.urandom(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=raw_salt, n=16384, r=8, p=1)
    return f"{raw_salt.hex()}:{digest.hex()}"


def _verify_password(password: str, stored: str | None) -> bool:
    if not stored or ":" not in stored:
        return False
    salt_hex, digest_hex = stored.split(":", 1)
    try:
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except ValueError:
        return False
    actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1)
    return hmac.compare_digest(actual, expected)


def _daily_limit_for_tier(tier: UsageTierType) -> int:
    env_map = {
        "guest": ("FREE_GUEST_AI_DAILY_LIMIT", 2),
        "free": ("FREE_USER_AI_DAILY_LIMIT", 5),
        "pro": ("PRO_USER_AI_DAILY_LIMIT", 100),
    }
    var, default_val = env_map[tier]
    try:
        return max(0, int(os.environ.get(var, str(default_val))))
    except ValueError:
        return default_val


def _utc_day() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


class UserRecord(BaseModel):
    """Public-safe user record (never includes password hashes)."""

    id: str
    tenant_id: str
    email: str
    name: str
    tier: TierType
    provider: ProviderType
    role: RoleType = "client"
    created_at: str
    # Epoch seconds before which issued access tokens are revoked. Excluded
    # from model_dump() so it never leaves the server.
    tokens_valid_after: float = Field(default=0.0, exclude=True)


class UsageStatus(BaseModel):
    """Daily AI consultation quota snapshot."""

    tier: UsageTierType
    used_today: int
    daily_limit: int
    remaining: int


class SavedChartRecord(BaseModel):
    """Saved natal birth chart belonging to a user within a tenant."""

    id: str
    label: str
    birth: dict[str, Any]
    created_at: str


class FeedbackRecord(BaseModel):
    """A thumbs up or down on one consultation answer."""

    message_id: str
    tenant_id: str
    user_id: str | None = None
    user_email: str | None = None
    rating: Literal["up", "down"]
    model: str | None = None
    comment: str | None = None
    created_at: str


class AuthStore:
    """Thread-safe SQLite store for multi-tenant auth and AI quota accounting."""

    def __init__(self, db_path: str | Path | None = None) -> None:
        raw_path = db_path or os.environ.get("AUTH_DB_PATH", "data/nakshatra.db")
        self._db_path = Path(raw_path)
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, timeout=10.0, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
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
                    tokens_valid_after REAL NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    UNIQUE(tenant_id, email)
                );
                CREATE TABLE IF NOT EXISTS ai_usage (
                    subject_key TEXT NOT NULL,
                    day_utc TEXT NOT NULL,
                    count INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY(subject_key, day_utc)
                );
                CREATE TABLE IF NOT EXISTS saved_charts (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    label TEXT NOT NULL,
                    birth_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_saved_charts_owner
                    ON saved_charts (tenant_id, user_id, created_at);
                CREATE TABLE IF NOT EXISTS feedback (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    message_id TEXT NOT NULL,
                    tenant_id TEXT NOT NULL,
                    user_id TEXT,
                    rating TEXT NOT NULL,
                    model TEXT,
                    comment TEXT,
                    created_at TEXT NOT NULL,
                    UNIQUE(tenant_id, message_id)
                );
                CREATE TABLE IF NOT EXISTS billing_checkouts (
                    session_id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS password_resets (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    tenant_id TEXT NOT NULL,
                    expires_at REAL NOT NULL,
                    used_at TEXT
                );
                """
            )
            # Lightweight migration for databases created before the role column.
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(users)")}
            if "role" not in columns:
                conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'client'")
            if "tokens_valid_after" not in columns:
                conn.execute(
                    "ALTER TABLE users ADD COLUMN tokens_valid_after REAL NOT NULL DEFAULT 0"
                )

    @staticmethod
    def _row_to_user(row: sqlite3.Row) -> UserRecord:
        tier_val: TierType = "pro" if row["tier"] == "pro" else "free"
        prov_val: ProviderType = "google" if row["provider"] == "google" else "password"
        keys = row.keys()
        raw_role = row["role"] if "role" in keys else "client"
        role_val: RoleType = "astrologer" if raw_role == "astrologer" else "client"
        try:
            tokens_valid_after = float(row["tokens_valid_after"] or 0.0) if "tokens_valid_after" in keys else 0.0
        except (TypeError, ValueError):
            tokens_valid_after = 0.0
        return UserRecord(
            id=str(row["id"]),
            tenant_id=str(row["tenant_id"]),
            email=str(row["email"]),
            name=str(row["name"]),
            tier=tier_val,
            provider=prov_val,
            role=role_val,
            created_at=str(row["created_at"]),
            tokens_valid_after=tokens_valid_after,
        )

    def create_user(
        self, email: str, password: str, name: str = "", tenant_id: str = "default"
    ) -> UserRecord:
        norm_email = email.strip().lower()
        if "@" not in norm_email or len(norm_email) > 254 or any(c in norm_email for c in "\r\n"):
            raise ValueError("Valid email address required.")
        pw_hash = _hash_password(password)
        uid = str(uuid.uuid4())
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            try:
                conn.execute(
                    """
                    INSERT INTO users (id, tenant_id, email, name, password_hash, provider, tier, created_at)
                    VALUES (?, ?, ?, ?, ?, 'password', 'free', ?)
                    """,
                    (uid, tenant_id, norm_email, name.strip(), pw_hash, now_iso),
                )
            except sqlite3.IntegrityError as exc:
                raise ValueError("An account with this email already exists.") from exc
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            assert row is not None
            return self._row_to_user(row)

    def authenticate_password(
        self, email: str, password: str, tenant_id: str = "default"
    ) -> UserRecord | None:
        norm_email = email.strip().lower()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE tenant_id = ? AND email = ?",
                (tenant_id, norm_email),
            ).fetchone()
            if row is None or not _verify_password(password, row["password_hash"]):
                return None
            return self._row_to_user(row)

    def upsert_google_user(
        self, email: str, name: str, google_sub: str, tenant_id: str = "default"
    ) -> UserRecord:
        norm_email = email.strip().lower()
        clean_name = name.strip()
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            existing = conn.execute(
                "SELECT * FROM users WHERE tenant_id = ? AND (google_sub = ? OR email = ?)",
                (tenant_id, google_sub, norm_email),
            ).fetchone()
            if existing is not None:
                existing_sub = str(existing["google_sub"] or "").strip()
                if existing_sub and existing_sub != google_sub:
                    raise ValueError("This email is linked to a different Google account.")
                if existing_sub == google_sub and str(existing["provider"]) == "google":
                    # Normal repeat Google sign-in: keep existing sessions valid.
                    conn.execute(
                        "UPDATE users SET name = COALESCE(NULLIF(?, ''), name) WHERE id = ?",
                        (clean_name, existing["id"]),
                    )
                else:
                    # First Google link for this account. Clear any password
                    # that someone else could have registered for this email,
                    # and revoke sessions issued before the link.
                    conn.execute(
                        """
                        UPDATE users
                        SET google_sub = ?, name = COALESCE(NULLIF(?, ''), name),
                            provider = 'google', password_hash = NULL,
                            tokens_valid_after = ?
                        WHERE id = ?
                        """,
                        (google_sub, clean_name, time.time(), existing["id"]),
                    )
                row = conn.execute("SELECT * FROM users WHERE id = ?", (existing["id"],)).fetchone()
                assert row is not None
                return self._row_to_user(row)

            uid = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO users (id, tenant_id, email, name, google_sub, provider, tier, created_at)
                VALUES (?, ?, ?, ?, ?, 'google', 'free', ?)
                """,
                (uid, tenant_id, norm_email, clean_name, google_sub, now_iso),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            assert row is not None
            return self._row_to_user(row)

    def get_user(self, user_id: str, tenant_id: str = "default") -> UserRecord | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE id = ? AND tenant_id = ?",
                (user_id, tenant_id),
            ).fetchone()
            return self._row_to_user(row) if row is not None else None

    def set_user_tier(
        self,
        user_id: str,
        tier: TierType,
        tenant_id: str = "default",
        stripe_customer_id: str | None = None,
    ) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE users
                SET tier = ?, stripe_customer_id = COALESCE(?, stripe_customer_id)
                WHERE id = ? AND tenant_id = ?
                """,
                (tier, stripe_customer_id, user_id, tenant_id),
            )
            return cur.rowcount > 0

    def set_user_role(
        self,
        user_id: str,
        role: RoleType,
        tenant_id: str = "default",
    ) -> bool:
        """Assign a local/dev role ("client" or "astrologer") to an account."""
        if role not in ("client", "astrologer"):
            raise ValueError("role must be 'client' or 'astrologer'")
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE users SET role = ? WHERE id = ? AND tenant_id = ?",
                (role, user_id, tenant_id),
            )
            return cur.rowcount > 0

    def find_user_by_email(
        self, email: str, tenant_id: str | None = None
    ) -> UserRecord | None:
        norm_email = email.strip().lower()
        with self._lock, self._connect() as conn:
            if tenant_id is not None:
                row = conn.execute(
                    "SELECT * FROM users WHERE tenant_id = ? AND email = ?",
                    (tenant_id, norm_email),
                ).fetchone()
            else:
                row = conn.execute(
                    """
                    SELECT * FROM users WHERE email = ?
                    ORDER BY CASE WHEN tenant_id = 'default' THEN 0 ELSE 1 END, created_at
                    LIMIT 1
                    """,
                    (norm_email,),
                ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def find_user_by_stripe_customer(self, customer_id: str) -> UserRecord | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE stripe_customer_id = ? LIMIT 1",
                (customer_id,),
            ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def list_users_with_usage(
        self, tenant_id: str | None = None, limit: int = 200
    ) -> list[dict[str, Any]]:
        """List users newest first with today's AI consultation count."""
        capped = max(1, min(int(limit), 1000))
        day = _utc_day()
        with self._lock, self._connect() as conn:
            if tenant_id is not None:
                rows = conn.execute(
                    """
                    SELECT u.*, COALESCE(a.count, 0) AS used_today
                    FROM users u
                    LEFT JOIN ai_usage a
                        ON a.subject_key = u.tenant_id || ':user:' || u.id AND a.day_utc = ?
                    WHERE u.tenant_id = ?
                    ORDER BY u.created_at DESC
                    LIMIT ?
                    """,
                    (day, tenant_id, capped),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT u.*, COALESCE(a.count, 0) AS used_today
                    FROM users u
                    LEFT JOIN ai_usage a
                        ON a.subject_key = u.tenant_id || ':user:' || u.id AND a.day_utc = ?
                    ORDER BY u.created_at DESC
                    LIMIT ?
                    """,
                    (day, capped),
                ).fetchall()
        out: list[dict[str, Any]] = []
        for row in rows:
            item = self._row_to_user(row).model_dump()
            item["used_today"] = int(row["used_today"] or 0)
            out.append(item)
        return out

    def count_users(self, tenant_id: str | None = None) -> dict[str, int]:
        with self._lock, self._connect() as conn:
            if tenant_id is not None:
                rows = conn.execute(
                    "SELECT tier, COUNT(*) AS n FROM users WHERE tenant_id = ? GROUP BY tier",
                    (tenant_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT tier, COUNT(*) AS n FROM users GROUP BY tier").fetchall()
        counts = {"total": 0, "free": 0, "pro": 0}
        for row in rows:
            n = int(row["n"] or 0)
            key = "pro" if row["tier"] == "pro" else "free"
            counts[key] += n
            counts["total"] += n
        return counts

    def ai_calls_today(self) -> int:
        day = _utc_day()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT COALESCE(SUM(count), 0) AS n FROM ai_usage WHERE day_utc = ?", (day,)
            ).fetchone()
        return int(row["n"] or 0) if row is not None else 0

    def save_checkout_session(
        self, session_id: str, tenant_id: str, user_id: str, provider: str
    ) -> None:
        """Remember a checkout session created by this server for webhook matching."""
        if not session_id:
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO billing_checkouts (session_id, tenant_id, user_id, provider, created_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(session_id) DO UPDATE SET
                    tenant_id = excluded.tenant_id,
                    user_id = excluded.user_id,
                    provider = excluded.provider
                """,
                (session_id, tenant_id, user_id, provider, now_iso),
            )

    def get_checkout_session(self, session_id: str) -> dict[str, str] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT session_id, tenant_id, user_id, provider FROM billing_checkouts WHERE session_id = ?",
                (session_id,),
            ).fetchone()
        if row is None:
            return None
        return {
            "session_id": str(row["session_id"]),
            "tenant_id": str(row["tenant_id"]),
            "user_id": str(row["user_id"]),
            "provider": str(row["provider"]),
        }

    def upsert_feedback(
        self,
        message_id: str,
        rating: str,
        tenant_id: str = "default",
        user_id: str | None = None,
        model: str | None = None,
        comment: str | None = None,
    ) -> None:
        if rating not in ("up", "down"):
            raise ValueError("rating must be 'up' or 'down'")
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO feedback (message_id, tenant_id, user_id, rating, model, comment, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(tenant_id, message_id) DO UPDATE SET
                    rating = excluded.rating,
                    user_id = COALESCE(excluded.user_id, feedback.user_id),
                    model = COALESCE(excluded.model, feedback.model),
                    comment = COALESCE(excluded.comment, feedback.comment),
                    created_at = excluded.created_at
                """,
                (message_id, tenant_id, user_id, rating, model, comment, now_iso),
            )

    def delete_feedback(self, message_id: str, tenant_id: str = "default") -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM feedback WHERE tenant_id = ? AND message_id = ?",
                (tenant_id, message_id),
            )
            return cur.rowcount > 0

    def get_feedback_owner(
        self, message_id: str, tenant_id: str = "default"
    ) -> tuple[bool, str | None]:
        """Return (exists, user_id) for one feedback row, for ownership checks."""
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT user_id FROM feedback WHERE tenant_id = ? AND message_id = ?",
                (tenant_id, message_id),
            ).fetchone()
        if row is None:
            return False, None
        return True, (str(row["user_id"]) if row["user_id"] else None)

    def list_feedback(
        self, tenant_id: str | None = None, limit: int = 100
    ) -> list[FeedbackRecord]:
        capped = max(1, min(int(limit), 500))
        with self._lock, self._connect() as conn:
            if tenant_id is not None:
                rows = conn.execute(
                    """
                    SELECT f.*, u.email AS user_email
                    FROM feedback f
                    LEFT JOIN users u ON u.id = f.user_id AND u.tenant_id = f.tenant_id
                    WHERE f.tenant_id = ?
                    ORDER BY f.created_at DESC
                    LIMIT ?
                    """,
                    (tenant_id, capped),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT f.*, u.email AS user_email
                    FROM feedback f
                    LEFT JOIN users u ON u.id = f.user_id AND u.tenant_id = f.tenant_id
                    ORDER BY f.created_at DESC
                    LIMIT ?
                    """,
                    (capped,),
                ).fetchall()
        out: list[FeedbackRecord] = []
        for row in rows:
            out.append(
                FeedbackRecord(
                    message_id=str(row["message_id"]),
                    tenant_id=str(row["tenant_id"]),
                    user_id=str(row["user_id"]) if row["user_id"] else None,
                    user_email=str(row["user_email"]) if row["user_email"] else None,
                    rating="up" if row["rating"] == "up" else "down",
                    model=str(row["model"]) if row["model"] else None,
                    comment=str(row["comment"]) if row["comment"] else None,
                    created_at=str(row["created_at"]),
                )
            )
        return out

    def feedback_counts(self, tenant_id: str | None = None) -> dict[str, int]:
        with self._lock, self._connect() as conn:
            if tenant_id is not None:
                rows = conn.execute(
                    "SELECT rating, COUNT(*) AS n FROM feedback WHERE tenant_id = ? GROUP BY rating",
                    (tenant_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT rating, COUNT(*) AS n FROM feedback GROUP BY rating").fetchall()
        counts = {"up": 0, "down": 0}
        for row in rows:
            if row["rating"] == "up":
                counts["up"] = int(row["n"] or 0)
            elif row["rating"] == "down":
                counts["down"] = int(row["n"] or 0)
        return counts

    def create_password_reset(
        self,
        user_id: str,
        token_hash: str,
        expires_at: float,
        tenant_id: str = "default",
    ) -> None:
        """Store a single-use reset token hash, replacing older tokens for the user."""
        with self._lock, self._connect() as conn:
            conn.execute(
                "DELETE FROM password_resets WHERE user_id = ? AND tenant_id = ?",
                (user_id, tenant_id),
            )
            conn.execute(
                """
                INSERT INTO password_resets (token_hash, user_id, tenant_id, expires_at, used_at)
                VALUES (?, ?, ?, ?, NULL)
                """,
                (token_hash, user_id, tenant_id, float(expires_at)),
            )

    def consume_password_reset(self, token_hash: str, new_password: str) -> bool:
        """Set a new password when the token hash is valid, unused and not expired."""
        pw_hash = _hash_password(new_password)
        now = time.time()
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                """
                SELECT user_id, tenant_id, expires_at, used_at
                FROM password_resets WHERE token_hash = ?
                """,
                (token_hash,),
            ).fetchone()
            if row is None or row["used_at"] is not None or float(row["expires_at"]) <= now:
                conn.execute("COMMIT")
                return False
            conn.execute(
                """
                UPDATE users
                SET password_hash = ?, tokens_valid_after = ?
                WHERE id = ? AND tenant_id = ?
                """,
                (pw_hash, now, row["user_id"], row["tenant_id"]),
            )
            conn.execute(
                "UPDATE password_resets SET used_at = ? WHERE token_hash = ?",
                (now_iso, token_hash),
            )
            conn.execute("COMMIT")
        return True

    def get_usage_status(self, subject_key: str, tier: UsageTierType) -> UsageStatus:
        limit = _daily_limit_for_tier(tier)
        day = _utc_day()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT count FROM ai_usage WHERE subject_key = ? AND day_utc = ?",
                (subject_key, day),
            ).fetchone()
            used = int(row["count"]) if row is not None else 0
        return UsageStatus(
            tier=tier,
            used_today=used,
            daily_limit=limit,
            remaining=max(0, limit - used),
        )

    def consume_ai_quota(
        self, subject_key: str, tier: UsageTierType, limit: int | None = None
    ) -> tuple[bool, UsageStatus]:
        daily_limit = _daily_limit_for_tier(tier) if limit is None else max(0, int(limit))
        day = _utc_day()
        with self._lock, self._connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                "SELECT count FROM ai_usage WHERE subject_key = ? AND day_utc = ?",
                (subject_key, day),
            ).fetchone()
            used = int(row["count"]) if row is not None else 0
            if used >= daily_limit:
                conn.execute("COMMIT")
                return False, UsageStatus(
                    tier=tier, used_today=used, daily_limit=daily_limit, remaining=0
                )
            new_used = used + 1
            conn.execute(
                """
                INSERT INTO ai_usage (subject_key, day_utc, count)
                VALUES (?, ?, ?)
                ON CONFLICT(subject_key, day_utc) DO UPDATE SET count = excluded.count
                """,
                (subject_key, day, new_used),
            )
            conn.execute("COMMIT")
        return True, UsageStatus(
            tier=tier,
            used_today=new_used,
            daily_limit=daily_limit,
            remaining=max(0, daily_limit - new_used),
        )

    def list_saved_charts(
        self, user_id: str, tenant_id: str = "default"
    ) -> list[SavedChartRecord]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id, label, birth_json, created_at
                FROM saved_charts
                WHERE tenant_id = ? AND user_id = ?
                ORDER BY created_at DESC
                """,
                (tenant_id, user_id),
            ).fetchall()
        out: list[SavedChartRecord] = []
        for row in rows:
            try:
                birth_data = json.loads(str(row["birth_json"]))
            except Exception:
                continue
            if isinstance(birth_data, dict):
                out.append(
                    SavedChartRecord(
                        id=str(row["id"]),
                        label=str(row["label"]),
                        birth=birth_data,
                        created_at=str(row["created_at"]),
                    )
                )
        return out

    def save_chart(
        self,
        user_id: str,
        label: str,
        birth: dict[str, Any],
        tenant_id: str = "default",
    ) -> SavedChartRecord:
        clean_label = label.strip()[:80] or "Saved Chart"
        cid = str(uuid.uuid4())
        now_iso = datetime.now(timezone.utc).isoformat()
        birth_json = json.dumps(birth, sort_keys=True)
        if len(birth_json.encode("utf-8")) > _MAX_SAVED_CHART_JSON_BYTES:
            raise ValueError("Saved chart data is too large.")
        with self._lock, self._connect() as conn:
            count_row = conn.execute(
                "SELECT COUNT(*) AS n FROM saved_charts WHERE tenant_id = ? AND user_id = ?",
                (tenant_id, user_id),
            ).fetchone()
            if count_row is not None and int(count_row["n"]) >= _MAX_SAVED_CHARTS_PER_USER:
                raise ValueError("Saved chart limit reached.")
            conn.execute(
                """
                INSERT INTO saved_charts (id, tenant_id, user_id, label, birth_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (cid, tenant_id, user_id, clean_label, birth_json, now_iso),
            )
        return SavedChartRecord(
            id=cid, label=clean_label, birth=dict(birth), created_at=now_iso
        )

    def delete_chart(
        self, user_id: str, chart_id: str, tenant_id: str = "default"
    ) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM saved_charts WHERE id = ? AND user_id = ? AND tenant_id = ?",
                (chart_id, user_id, tenant_id),
            )
            return cur.rowcount > 0


default_auth_store = AuthStore()
