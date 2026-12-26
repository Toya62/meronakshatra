"""Tests for SMTP TLS certificate verification in password reset email."""

from __future__ import annotations

import ssl

from nakshatra import emailer


def _configure_smtp(monkeypatch, port: str) -> None:
    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    monkeypatch.setenv("SMTP_FROM", "no-reply@example.test")
    monkeypatch.setenv("SMTP_PORT", port)


def test_smtp_ssl_passes_a_verifying_context(monkeypatch):
    _configure_smtp(monkeypatch, "465")
    captured: dict[str, object] = {}

    class FakeSMTPSSL:
        def __init__(self, host, port, timeout=None, context=None):
            captured["context"] = context

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def login(self, user, password):
            return None

        def send_message(self, msg):
            return None

    monkeypatch.setattr(emailer.smtplib, "SMTP_SSL", FakeSMTPSSL)
    emailer.send_password_reset_email("user@example.test", "https://example.test/reset")
    context = captured["context"]
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True


def test_starttls_passes_a_verifying_context(monkeypatch):
    _configure_smtp(monkeypatch, "587")
    captured: dict[str, object] = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout=None):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def ehlo(self):
            return None

        def starttls(self, context=None):
            captured["context"] = context

        def login(self, user, password):
            return None

        def send_message(self, msg):
            return None

    monkeypatch.setattr(emailer.smtplib, "SMTP", FakeSMTP)
    emailer.send_password_reset_email("user@example.test", "https://example.test/reset")
    context = captured["context"]
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True
