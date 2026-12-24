"""Integration tests for Dodo and Stripe billing webhooks that change the tier."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time

from fastapi.testclient import TestClient

from nakshatra.api import app


def _dodo_secret() -> str:
    return "whsec_" + base64.b64encode(b"test-dodo-secret").decode()


def _dodo_headers(body: bytes, secret: str, msg_id: str = "msg_1") -> dict[str, str]:
    ts = str(int(time.time()))
    key = base64.b64decode(secret[len("whsec_"):])
    signed = f"{msg_id}.{ts}.".encode() + body
    sig = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest()).decode()
    return {
        "webhook-id": msg_id,
        "webhook-timestamp": ts,
        "webhook-signature": f"v1,{sig}",
        "Content-Type": "application/json",
    }


def _stripe_headers(body: bytes, secret: str) -> dict[str, str]:
    ts = str(int(time.time()))
    sig = hmac.new(secret.encode(), ts.encode() + b"." + body, hashlib.sha256).hexdigest()
    return {"Stripe-Signature": f"t={ts},v1={sig}", "Content-Type": "application/json"}


def _register(client: TestClient, email: str = "pro@example.com") -> tuple[str, str]:
    res = client.post(
        "/auth/register",
        json={"email": email, "password": "password123", "name": "Pro"},
    )
    assert res.status_code == 201
    body = res.json()
    return str(body["access_token"]), str(body["user"]["id"])


def _tier(client: TestClient, token: str) -> str:
    res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    return str(res.json()["user"]["tier"])


def test_dodo_webhook_activates_and_revokes_pro(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "billing.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    secret = _dodo_secret()
    monkeypatch.setenv("DODO_PAYMENTS_WEBHOOK_KEY", secret)
    client = TestClient(app)
    token, user_id = _register(client)

    payload = {
        "type": "subscription.active",
        "data": {
            "subscription_id": "sub_1",
            "metadata": {"user_id": user_id, "tenant_id": "default"},
            "customer": {"email": "pro@example.com"},
        },
    }
    body = json.dumps(payload).encode()
    res = client.post("/billing/dodo-webhook", content=body, headers=_dodo_headers(body, secret))
    assert res.status_code == 200
    assert _tier(client, token) == "pro"

    # A cancel scheduled for the next billing date keeps access until then.
    scheduled = {
        "type": "subscription.cancelled",
        "data": {
            "subscription_id": "sub_1",
            "cancel_at_next_billing_date": True,
            "metadata": {"user_id": user_id, "tenant_id": "default"},
        },
    }
    body = json.dumps(scheduled).encode()
    res = client.post(
        "/billing/dodo-webhook", content=body, headers=_dodo_headers(body, secret, "msg_2")
    )
    assert res.status_code == 200
    assert _tier(client, token) == "pro"

    expired = {
        "type": "subscription.expired",
        "data": {
            "subscription_id": "sub_1",
            "metadata": {"user_id": user_id, "tenant_id": "default"},
        },
    }
    body = json.dumps(expired).encode()
    res = client.post(
        "/billing/dodo-webhook", content=body, headers=_dodo_headers(body, secret, "msg_3")
    )
    assert res.status_code == 200
    assert _tier(client, token) == "free"


def test_dodo_webhook_matches_saved_checkout_session(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "billing_session.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    secret = _dodo_secret()
    monkeypatch.setenv("DODO_PAYMENTS_WEBHOOK_KEY", secret)
    client = TestClient(app)
    token, user_id = _register(client, "session@example.com")
    store.save_checkout_session("cks_123", "default", user_id, "dodo")

    payload = {
        "type": "payment.succeeded",
        "data": {"checkout_session_id": "cks_123", "payment_id": "pay_1"},
    }
    body = json.dumps(payload).encode()
    res = client.post("/billing/dodo-webhook", content=body, headers=_dodo_headers(body, secret))
    assert res.status_code == 200
    assert _tier(client, token) == "pro"


def test_webhooks_reject_bad_signature_and_missing_config(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "billing_bad.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    client = TestClient(app)
    _register(client, "bad@example.com")

    monkeypatch.delenv("DODO_PAYMENTS_WEBHOOK_KEY", raising=False)
    body = b'{"type":"subscription.active","data":{}}'
    res = client.post("/billing/dodo-webhook", content=body)
    assert res.status_code == 501

    monkeypatch.setenv("DODO_PAYMENTS_WEBHOOK_KEY", _dodo_secret())
    res = client.post(
        "/billing/dodo-webhook",
        content=body,
        headers={
            "webhook-id": "msg_x",
            "webhook-timestamp": str(int(time.time())),
            "webhook-signature": "v1,invalid",
        },
    )
    assert res.status_code == 401

    monkeypatch.delenv("STRIPE_WEBHOOK_SECRET", raising=False)
    assert client.post("/billing/stripe-webhook", content=body).status_code == 501

    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_stripe_test")
    res = client.post(
        "/billing/stripe-webhook",
        content=body,
        headers={"Stripe-Signature": "t=1,v1=deadbeef"},
    )
    assert res.status_code == 401


def test_stripe_webhook_activates_then_cancels_by_customer(tmp_path, monkeypatch):
    from nakshatra import auth_store as auth_mod

    store = auth_mod.AuthStore(tmp_path / "billing_stripe.db")
    monkeypatch.setattr(auth_mod, "default_auth_store", store)
    secret = "whsec_stripe_test"
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", secret)
    client = TestClient(app)
    token, user_id = _register(client, "stripe@example.com")

    completed = {
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "client_reference_id": f"default:{user_id}",
                "customer": "cus_test_1",
                "subscription": "sub_test_1",
                "payment_status": "paid",
                "metadata": {"tenant_id": "default", "user_id": user_id},
            }
        },
    }
    body = json.dumps(completed).encode()
    res = client.post("/billing/stripe-webhook", content=body, headers=_stripe_headers(body, secret))
    assert res.status_code == 200
    assert _tier(client, token) == "pro"

    # The subscription event only carries the Stripe customer id.
    deleted = {
        "type": "customer.subscription.deleted",
        "data": {"object": {"id": "sub_test_1", "customer": "cus_test_1", "status": "canceled"}},
    }
    body = json.dumps(deleted).encode()
    res = client.post("/billing/stripe-webhook", content=body, headers=_stripe_headers(body, secret))
    assert res.status_code == 200
    assert _tier(client, token) == "free"
