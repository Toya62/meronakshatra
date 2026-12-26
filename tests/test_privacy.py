"""
Unit tests for GDPR privacy guard, zero-log middleware, and privacy policy endpoint.
"""

from __future__ import annotations

import logging

from fastapi.testclient import TestClient

from nakshatra.api import app
from nakshatra.privacy import (
    PrivacySanitizerFilter,
    get_privacy_statement,
)


def test_get_privacy_statement():
    """Verify the privacy statement describes what is stored and what is not."""
    stmt = get_privacy_statement()
    assert "policy" in stmt
    assert "not saved to our database" in stmt["data_retention"]
    assert "stored on your account" in stmt["data_retention"]
    assert "GDPR" in stmt["gdpr_compliance"]["lawful_basis"]
    assert "payments" in stmt["third_party_details"]


def test_privacy_sanitizer_filter():
    """Verify logger filter scrubs coordinates, query params, and names from log records."""
    log_filter = PrivacySanitizerFilter()
    record = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname="test.py",
        lineno=10,
        msg="GET /chart?latitude=27.8667&longitude=83.4833&place_name=Palpa&q=Kathmandu HTTP/1.1",
        args=(),
        exc_info=None,
    )
    result = log_filter.filter(record)
    assert result is True
    assert "27.8667" not in record.msg
    assert "83.4833" not in record.msg
    assert "Palpa" not in record.msg
    assert "Kathmandu" not in record.msg
    assert "[SCRUBBED_GDPR]" in record.msg


def test_privacy_sanitizer_scrubs_birth_date_and_time_fields():
    log_filter = PrivacySanitizerFilter()
    record = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname="test.py",
        lineno=11,
        msg=(
            "GET /chart?year=1990&month=5&day=15&hour=14&minute=30&second=0"
            "&timezone=Asia%2FKolkata&days=7 HTTP/1.1"
        ),
        args=(),
        exc_info=None,
    )
    assert log_filter.filter(record) is True
    for leaked in ("1990", "month=5", "day=15", "hour=14", "minute=30", "second=0", "Asia%2FKolkata"):
        assert leaked not in record.msg
    # Non-sensitive window parameters stay visible.
    assert "days=7" in record.msg

    json_record = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname="test.py",
        lineno=12,
        msg=(
            '{"year": 1990, "month": 5, "day": 15, "hour": 14, "minute": 30, '
            '"second": 0, "timezone": "Asia/Kolkata", "days": 7, "latitude": 18.5}'
        ),
        args=(),
        exc_info=None,
    )
    assert log_filter.filter(json_record) is True
    for leaked in ("1990", "Asia/Kolkata", "18.5"):
        assert leaked not in json_record.msg
    assert '"days": 7' in json_record.msg


def test_privacy_endpoint_and_headers():
    """Verify /privacy endpoint and automatic GDPR privacy response headers."""
    client = TestClient(app)

    res = client.get("/privacy")
    assert res.status_code == 200
    data = res.json()
    assert "not saved to our database" in data["data_retention"]

    # Verify security & privacy headers injected by PrivacyMiddleware
    assert res.headers.get("x-data-policy") == "ephemeral-compute"
    assert "GDPR" in res.headers.get("x-privacy-standard", "")
    assert res.headers.get("referrer-policy") == "no-referrer"
    assert "no-store" in res.headers.get("cache-control", "")
