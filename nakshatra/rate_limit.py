"""
Rate Limiting Middleware for Nakshatra API.

In-memory sliding-window counter rate limiter per client IP.
Configurable via RATE_LIMIT_PER_MINUTE env var (default: 60 rpm). Set to 0 to disable.
"""

from __future__ import annotations

import os
import time
from collections import defaultdict
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from nakshatra.client_ip import get_client_ip
from nakshatra.tenancy import TenantRegistry, default_tenant_registry


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Sliding-window rate limiter per (tenant_id, client IP)."""

    def __init__(
        self,
        app: Any,
        requests_per_minute: int | None = None,
        registry: TenantRegistry | None = None,
    ) -> None:
        super().__init__(app)
        self._explicit_rpm = requests_per_minute is not None
        self._registry = registry or default_tenant_registry
        if requests_per_minute is None:
            rpm_str = os.environ.get("RATE_LIMIT_PER_MINUTE", "60")
            try:
                self.rpm = int(rpm_str)
            except ValueError:
                self.rpm = 60
        else:
            self.rpm = requests_per_minute

        self._records: dict[str, list[float]] = defaultdict(list)
        self._exempt_paths = {
            "/health",
            "/docs",
            "/redoc",
            "/openapi.json",
            "/legal/licensing",
            "/privacy",
            "/billing/dodo-webhook",
            "/billing/stripe-webhook",
        }

    def _get_client_ip(self, request: Request) -> str:
        # Forwarded headers count only from trusted proxies (see nakshatra.client_ip).
        return get_client_ip(request)

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.url.path in self._exempt_paths:
            return await call_next(request)

        tenant_id = "default"
        rpm_limit = self.rpm
        if not self._explicit_rpm:
            try:
                t_ctx = self._registry.resolve_from_headers(
                    host=request.headers.get("host"),
                    x_tenant_id=request.headers.get("x-tenant-id"),
                    x_api_key=request.headers.get("x-api-key"),
                    authorization=request.headers.get("authorization"),
                )
                tenant_id = t_ctx.tenant_id
                # The global limit is a ceiling: a tenant config may lower
                # it, but it cannot raise it. The global disable
                # (RATE_LIMIT_PER_MINUTE=0, used by the test suite) also wins
                # over the tenant config, so tenant defaults never re-enable
                # limiting when the global limit is disabled.
                if self.rpm > 0:
                    tenant_rpm = t_ctx.config.rpm_limit
                    rpm_limit = tenant_rpm if 0 < tenant_rpm < self.rpm else self.rpm
            except Exception:
                # Never key the limiter by an unverified client header: a
                # caller could rotate unknown tenant IDs to get fresh buckets.
                # Every unresolved request shares one fixed bucket per IP and
                # the global limit.
                tenant_id = "__unresolved__"
                rpm_limit = self.rpm

        if rpm_limit <= 0:
            return await call_next(request)

        now = time.time()
        client_ip = self._get_client_ip(request)
        bucket_key = f"{tenant_id}:{client_ip}"
        window_start = now - 60.0

        # Purge timestamps older than 60s
        timestamps = [t for t in self._records[bucket_key] if t > window_start]
        if timestamps:
            self._records[bucket_key] = timestamps
        else:
            self._records.pop(bucket_key, None)

        # Periodic prune if cache grows large
        if len(self._records) > 5000:
            stale = [ip for ip, ts in self._records.items() if not ts or ts[-1] <= window_start]
            for ip in stale:
                self._records.pop(ip, None)

        if len(timestamps) >= rpm_limit:
            retry_after = int(60.0 - (now - timestamps[0])) + 1
            headers = {
                "X-RateLimit-Limit": str(rpm_limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": str(int(now + retry_after)),
                "Retry-After": str(max(1, retry_after)),
            }
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please slow down."},
                headers=headers,
            )

        self._records[bucket_key].append(now)
        remaining = max(0, rpm_limit - len(self._records[bucket_key]))
        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(rpm_limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        response.headers["X-RateLimit-Reset"] = str(int(now + 60))
        return response
