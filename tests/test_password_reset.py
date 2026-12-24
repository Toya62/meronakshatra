"""Integration tests for the password reset flow."""

from __future__ import annotations

from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from nakshatra.api import app


def _register(client: TestClient, email: str = "reset@example.com") -> None:
    res = client.post(
        "/auth/register",
        json={"email": email, "password": "oldpassword1", "name": "Reset"},
    )
    assert res.status_code == 201


def test_forgot_requires_email_delivery_config(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    monkeypatch.setattr(auth_mod, "default_auth_store", auth_mod.AuthStore(tmp_path / "reset.db"))
    monkeypatch.delenv("SMTP_HOST", raising=False)
    monkeypatch.delenv("SMTP_FROM", raising=False)
    client = TestClient(app)
    _register(client)

    res = client.post("/auth/password/forgot", json={"email": "reset@example.com"})
    assert res.status_code == 503
    assert "not set up" in res.json()["detail"].lower()


def test_forgot_and_reset_password(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod
    from nakshatra import emailer

    monkeypatch.setattr(auth_mod, "default_auth_store", auth_mod.AuthStore(tmp_path / "reset.db"))
    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    monkeypatch.setenv("SMTP_FROM", "Nakshatra <no-reply@example.test>")
    monkeypatch.setenv("APP_BASE_URL", "https://nakshatra.example.test")

    sent: list[tuple[str, str]] = []
    monkeypatch.setattr(
        emailer,
        "send_password_reset_email",
        lambda to_email, reset_url: sent.append((to_email, reset_url)),
    )
    client = TestClient(app)
    _register(client)

    # Unknown email gets the same reply and sends nothing.
    unknown = client.post("/auth/password/forgot", json={"email": "nobody@example.com"})
    assert unknown.status_code == 200
    assert sent == []

    res = client.post("/auth/password/forgot", json={"email": "reset@example.com"})
    assert res.status_code == 200
    assert len(sent) == 1
    to_email, reset_url = sent[0]
    assert to_email == "reset@example.com"
    parsed = urlparse(reset_url)
    assert parsed.netloc == "nakshatra.example.test"
    token = parse_qs(parsed.query)["reset_token"][0]

    short = client.post(
        "/auth/password/reset", json={"token": token, "new_password": "short"}
    )
    assert short.status_code == 400

    ok = client.post(
        "/auth/password/reset", json={"token": token, "new_password": "newpassword2"}
    )
    assert ok.status_code == 200

    old_login = client.post(
        "/auth/login", json={"email": "reset@example.com", "password": "oldpassword1"}
    )
    assert old_login.status_code == 401
    new_login = client.post(
        "/auth/login", json={"email": "reset@example.com", "password": "newpassword2"}
    )
    assert new_login.status_code == 200

    reuse = client.post(
        "/auth/password/reset", json={"token": token, "new_password": "anotherpass3"}
    )
    assert reuse.status_code == 400

    bad_token = client.post(
        "/auth/password/reset", json={"token": "x" * 32, "new_password": "anotherpass3"}
    )
    assert bad_token.status_code == 400


def test_forgot_throttles_repeat_requests_per_email(tmp_path, monkeypatch):
    from nakshatra import api as api_mod
    from nakshatra import auth_store as auth_mod
    from nakshatra import emailer

    api_mod._PASSWORD_RESET_LAST_SENT.clear()
    monkeypatch.setattr(auth_mod, "default_auth_store", auth_mod.AuthStore(tmp_path / "throttle.db"))
    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    monkeypatch.setenv("SMTP_FROM", "Nakshatra <no-reply@example.test>")
    monkeypatch.setenv("PASSWORD_RESET_COOLDOWN_SEC", "60")

    sent: list[str] = []
    monkeypatch.setattr(
        emailer,
        "send_password_reset_email",
        lambda to_email, _url: sent.append(to_email),
    )
    client = TestClient(app)
    _register(client, email="spam@example.com")

    first = client.post("/auth/password/forgot", json={"email": "spam@example.com"})
    second = client.post("/auth/password/forgot", json={"email": "SPAM@example.com"})
    assert first.status_code == 200
    assert second.status_code == 200
    assert len(sent) == 1
