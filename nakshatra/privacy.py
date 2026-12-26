"""
Privacy statement and log scrubbing for Nakshatra.

Birth details are sensitive personal data. Calculations run in memory, server
logs scrub coordinates and names, and the privacy statement below describes
exactly what is kept and what is not.
"""

from __future__ import annotations

import logging
import re
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("nakshatra.privacy")

# Regex to scrub sensitive coordinate patterns from logged URLs / query params
LAT_LON_PATTERN = re.compile(r"(latitude|longitude|lat|lon)=[-+]?\d*\.?\d+", re.IGNORECASE)
PERSON_NAME_PATTERN = re.compile(r"(place_name|bride_name|groom_name)=[^&]+", re.IGNORECASE)
SEARCH_QUERY_PATTERN = re.compile(r"(\b(?:q|query)=)[^&\s]+", re.IGNORECASE)
# Birth date and time fields appear on GET /chart, /muhurtha and /ai routes.
DOB_QUERY_PATTERN = re.compile(
    r"(?<![A-Za-z0-9_])((?:year|month|day|hour|minute|second|timezone)=)[^&\s]+",
    re.IGNORECASE,
)

# JSON patterns: "latitude": 27.7172, "place_name": "Kathmandu", "q": "Kathmandu"
JSON_COORD_PATTERN = re.compile(
    r'("(?:latitude|longitude|lat|lon)"\s*:\s*)[-+]?\d*\.?\d+',
    re.IGNORECASE,
)
JSON_NAME_PATTERN = re.compile(
    r'("(?:place_name|bride_name|groom_name)"\s*:\s*)"[^"]*"',
    re.IGNORECASE,
)
JSON_SEARCH_PATTERN = re.compile(
    r'("(?:q|query)"\s*:\s*)"[^"]*"',
    re.IGNORECASE,
)
JSON_DOB_PATTERN = re.compile(
    r'("(?:year|month|day|hour|minute|second|timezone)"\s*:\s*)(?:"[^"]*"|[-+]?\d*\.?\d+)',
    re.IGNORECASE,
)


def _sanitize_string(text: str) -> str:
    text = LAT_LON_PATTERN.sub(r"\1=[SCRUBBED_GDPR]", text)
    text = PERSON_NAME_PATTERN.sub(r"\1=[SCRUBBED_GDPR]", text)
    text = SEARCH_QUERY_PATTERN.sub(r"\1[SCRUBBED_GDPR]", text)
    text = DOB_QUERY_PATTERN.sub(r"\1[SCRUBBED_GDPR]", text)
    text = JSON_COORD_PATTERN.sub(r'\1"[SCRUBBED_GDPR]"', text)
    text = JSON_NAME_PATTERN.sub(r'\1"[SCRUBBED_GDPR]"', text)
    text = JSON_SEARCH_PATTERN.sub(r'\1"[SCRUBBED_GDPR]"', text)
    text = JSON_DOB_PATTERN.sub(r'\1"[SCRUBBED_GDPR]"', text)
    return text


class PrivacySanitizerFilter(logging.Filter):
    """
    Logging filter that sanitizes birth coordinates and names from log records,
    including query strings, JSON payloads, and formatted argument tuples/dicts.
    """

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _sanitize_string(record.msg)

        if record.args:
            if isinstance(record.args, tuple):
                record.args = tuple(
                    _sanitize_string(str(arg)) if isinstance(arg, (str, float, int)) else arg
                    for arg in record.args
                )
            elif isinstance(record.args, dict):
                record.args = {
                    k: (_sanitize_string(str(v)) if isinstance(v, (str, float, int)) else v)
                    for k, v in record.args.items()
                }
        return True


class PrivacyMiddleware(BaseHTTPMiddleware):
    """
    Middleware that adds privacy headers and keeps sensitive responses uncached.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)

        # Responses that can contain birth data are never cached by shared proxies.
        response.headers["X-Data-Policy"] = "ephemeral-compute"
        response.headers["X-Privacy-Standard"] = "GDPR-data-minimization"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"

        return response


def setup_privacy_logging() -> None:
    """
    Attach PrivacySanitizerFilter to root and uvicorn loggers.
    Ensures query parameters, birthplace search terms, and coordinates are scrubbed.
    """
    filter_instance = PrivacySanitizerFilter()
    for logger_name in ("", "uvicorn", "uvicorn.access", "uvicorn.error", "fastapi"):
        logger = logging.getLogger(logger_name)
        if not any(isinstance(f, PrivacySanitizerFilter) for f in logger.filters):
            logger.addFilter(filter_instance)
        for handler in logger.handlers:
            if not any(isinstance(f, PrivacySanitizerFilter) for f in handler.filters):
                handler.addFilter(filter_instance)


def get_privacy_statement() -> dict[str, Any]:
    """Return the plain data handling statement shown on /privacy."""
    return {
        "policy": "Ephemeral calculation with optional saved charts",
        "data_retention": (
            "Guest birth details are used in memory to calculate your chart and are not saved to our "
            "database. If you create an account and save a chart, it is stored on your account until "
            "you delete it. Recent AI chat turns stay in server memory for up to 24 hours to give "
            "follow-up context; your chat history is also saved in your browser. We keep daily AI "
            "question counts per account or IP address to enforce free limits, and thumbs feedback "
            "without the question or answer text."
        ),
        "gdpr_compliance": {
            "lawful_basis": (
                "Contract and consent (GDPR Article 6). Birth details are processed only to provide "
                "the calculation or reading you request."
            ),
            "logging_policy": (
                "Server logs scrub geographical coordinates, search queries, and personal names via "
                "PrivacySanitizerFilter. Question text and birth data are not logged."
            ),
            "data_portability": (
                "Charts can be exported as JSON, SVG or PNG directly from the app. Saved charts can "
                "be deleted in the app at any time."
            ),
            "right_to_erasure": (
                "Saved charts can be deleted in the app at any time. Guest calculations leave no "
                "database record. Account deletion requests go through the project issue tracker."
            ),
        },
        "third_party_sharing": (
            "Birth details go to the Mero Nakshatra server for calculation. AI providers listed below "
            "receive your question and chart context when you ask for an AI reading. Payments are "
            "handled by Dodo Payments or Stripe. Google Sign-In is optional."
        ),
        "third_party_details": {
            "calculations": (
                "100% local execution via embedded Swiss Ephemeris C-engine (pyswisseph). "
                "Zero outbound network calls."
            ),
            "geocoding": (
                "Local-first with 400+ built-in major cities. Fallback searches query OpenStreetMap "
                "Nominatim with scrubbed query logging."
            ),
            "ai_consultation": (
                "The /rag/ask endpoints send your question, recent chat turns and (when included) "
                "chart context to the configured AI provider to write the answer. A deterministic "
                "template answer is used when no provider is available."
            ),
            "payments": (
                "Pro checkout and billing are handled by Dodo Payments or Stripe. They receive your "
                "email address and payment details. Mero Nakshatra does not store card details."
            ),
            "sign_in": (
                "Google Sign-In is optional and shares your email address and name when you choose it."
            ),
        },
    }
