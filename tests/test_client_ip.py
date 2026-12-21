"""Tests for trusted-proxy client IP resolution in rate limits and guest quotas."""

from __future__ import annotations

from starlette.requests import Request

from nakshatra.client_ip import get_client_ip, is_trusted_proxy


def _make_request(peer: str, headers: dict[str, str] | None = None) -> Request:
    raw_headers = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": raw_headers,
        "client": (peer, 50000),
        "server": ("testserver", 80),
        "scheme": "http",
        "query_string": b"",
    }
    return Request(scope)


def test_untrusted_peer_cannot_spoof_forwarded_ip():
    req = _make_request("203.0.113.50", {"x-forwarded-for": "1.2.3.4"})
    assert get_client_ip(req) == "203.0.113.50"

    req_real = _make_request("203.0.113.50", {"x-real-ip": "1.2.3.4"})
    assert get_client_ip(req_real) == "203.0.113.50"


def test_trusted_proxy_uses_rightmost_forwarded_entry():
    req = _make_request("172.18.0.5", {"x-forwarded-for": "1.2.3.4, 203.0.113.7"})
    assert get_client_ip(req) == "203.0.113.7"

    req_invalid = _make_request("172.18.0.5", {"x-forwarded-for": "1.2.3.4, garbage"})
    assert get_client_ip(req_invalid) == "172.18.0.5"


def test_trusted_proxy_env_adds_custom_cidrs(monkeypatch):
    monkeypatch.setenv("TRUSTED_PROXIES", "198.51.100.0/24")
    assert is_trusted_proxy("198.51.100.10")
    assert not is_trusted_proxy("203.0.113.10")


def test_rate_limit_ignores_spoofed_forwarded_for(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from nakshatra.rate_limit import RateLimitMiddleware
    from nakshatra.tenancy import TenantConfig, TenantRegistry

    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "60")
    registry = TenantRegistry(
        tenants={"default": TenantConfig(tenant_id="default", rpm_limit=1)}
    )
    app = FastAPI()
    app.add_middleware(RateLimitMiddleware, registry=registry)

    @app.get("/ping")
    def ping():
        return {"ok": True}

    client = TestClient(app)
    first = client.get("/ping", headers={"X-Forwarded-For": "1.1.1.1"})
    second = client.get("/ping", headers={"X-Forwarded-For": "2.2.2.2"})
    assert first.status_code == 200
    assert second.status_code == 429


def test_guest_quota_ignores_spoofed_forwarded_for(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from nakshatra import api as api_mod
    from nakshatra import auth_store as auth_mod
    from nakshatra.ai.synthesize import Answer

    store = auth_mod.AuthStore(tmp_path / "guest_quota.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    monkeypatch.setenv("FREE_GUEST_AI_DAILY_LIMIT", "1")

    class _StubService:
        def ask(self, *_a, **_kw):
            return (
                Answer(question="q", answer="Sun in 10th [1].", citations=[], model="stub"),
                [],
            )

        def retrieval_mode(self, *_a, **_kw):
            return "bm25-only"

    monkeypatch.setattr(api_mod, "_rag_service", _StubService())
    client = TestClient(api_mod.app)

    r1 = client.post(
        "/rag/ask",
        json={"question": "Career?"},
        headers={"X-Forwarded-For": "1.1.1.1"},
    )
    r2 = client.post(
        "/rag/ask",
        json={"question": "Career?"},
        headers={"X-Forwarded-For": "2.2.2.2"},
    )
    assert r1.status_code == 200
    assert r2.status_code == 429
