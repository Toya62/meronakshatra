"""Minimal SMTP delivery for password reset links (standard library only)."""

from __future__ import annotations

import os
import smtplib
import ssl
from email.message import EmailMessage


class EmailNotConfigured(RuntimeError):
    """Raised when SMTP settings are missing on the server."""


def email_delivery_configured() -> bool:
    """Return True when the server has enough SMTP settings to send mail."""
    return bool(os.environ.get("SMTP_HOST", "").strip() and os.environ.get("SMTP_FROM", "").strip())


def send_password_reset_email(to_email: str, reset_url: str) -> None:
    """Send a password reset link. Raises EmailNotConfigured or an SMTP error."""
    if not email_delivery_configured():
        raise EmailNotConfigured(
            "SMTP_HOST and SMTP_FROM must be set to send password reset email."
        )
    host = os.environ.get("SMTP_HOST", "").strip()
    try:
        port = int(os.environ.get("SMTP_PORT", "587"))
    except ValueError:
        port = 587
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "")
    sender = os.environ.get("SMTP_FROM", "").strip()
    use_starttls = os.environ.get("SMTP_STARTTLS", "true").strip().lower() not in (
        "0",
        "false",
        "no",
    )

    msg = EmailMessage()
    msg["Subject"] = "Reset your Mero Nakshatra password"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        "We received a request to reset your Mero Nakshatra password.\n\n"
        f"Open this link within 30 minutes:\n{reset_url}\n\n"
        "If you did not ask for this, ignore this email. Your password will not change.\n"
    )

    # Verify the SMTP server certificate for both implicit TLS and STARTTLS.
    tls_context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=15, context=tls_context) as smtp:
            if user:
                smtp.login(user, password)
            smtp.send_message(msg)
        return

    with smtplib.SMTP(host, port, timeout=15) as smtp:
        smtp.ehlo()
        if use_starttls:
            smtp.starttls(context=tls_context)
            smtp.ehlo()
        if user:
            smtp.login(user, password)
        smtp.send_message(msg)
