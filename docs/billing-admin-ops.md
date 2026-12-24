# Billing, Admin and Account Operations

This guide covers the settings needed to turn on Pro payments, the admin page, answer feedback and password reset.

## 1. Billing (Dodo Payments or Stripe)

Checkout is enabled when one provider is configured on the backend. Dodo Payments is the recommended provider for Nepal: it is a merchant of record that lists Nepal as an accepted country, and Stripe does not offer merchant accounts for Nepal.

### Dodo Payments

Set these variables on the server:

- `DODO_PAYMENTS_API_KEY`: API key from the Dodo dashboard.
- `DODO_PRODUCT_ID`: product id for the $9/month Pro plan.
- `DODO_PAYMENTS_ENVIRONMENT`: `test_mode` or `live_mode`.
- `DODO_PAYMENTS_WEBHOOK_KEY`: signing secret for the webhook endpoint (starts with `whsec_`).
- `BILLING_SUCCESS_URL`: where the buyer returns after payment. Use `https://nakshatra-light.duckdns.org/?upgraded=1`.
- `BILLING_CANCEL_URL`: optional cancel URL. Use `https://nakshatra-light.duckdns.org/?upgrade_cancelled=1`.

Create a webhook in the Dodo dashboard with endpoint:

```
https://nakshatra-light.duckdns.org/api/py/billing/dodo-webhook
```

Subscribe it to these events:

- `payment.succeeded`
- `subscription.active`
- `subscription.renewed`
- `subscription.reactivated`
- `subscription.unpaused`
- `subscription.updated`
- `subscription.plan_changed`
- `subscription.cancelled`
- `subscription.expired`
- `subscription.on_hold`
- `subscription.paused`
- `subscription.failed`

Behavior:

- `subscription.active`, `payment.succeeded`, `subscription.renewed` and the resume events set the account to Pro.
- `subscription.cancelled` with `cancel_at_next_billing_date: true` keeps Pro until the period ends. `subscription.expired` sets the account to Free.
- `subscription.on_hold`, `subscription.paused` and `subscription.failed` set the account to Free.
- The webhook finds the account by the saved checkout session id, then by metadata (`tenant_id`, `user_id`), then by customer email.

### Stripe

Set these variables:

- `STRIPE_SECRET_KEY`
- `STRIPE_PRO_PRICE_ID`
- `STRIPE_WEBHOOK_SECRET`
- `BILLING_SUCCESS_URL` and `BILLING_CANCEL_URL` as above.

Create a Stripe webhook with endpoint `https://nakshatra-light.duckdns.org/api/py/billing/stripe-webhook` and events:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

The Next.js proxy forwards `stripe-signature`, `webhook-id`, `webhook-timestamp` and `webhook-signature` headers, so webhooks work through the site URL.

Webhook handlers verify signatures with the standard library. A missing secret returns 501. A bad or stale signature returns 401. A valid event for an unknown user returns 200 and writes a warning to the log.

The frontend shows a status banner when the buyer returns with `?upgraded=1` or `?upgrade_cancelled=1`. It polls account state for one minute while the webhook arrives. Dodo can take 2 to 10 minutes to send `payment.succeeded` for a first subscription charge, so a slow banner update is expected; `subscription.active` usually arrives sooner.

## 2. Admin page

Set `ADMIN_API_KEY` on the server (a long random string). Without it, all `/admin/*` endpoints return 503.

Open `https://nakshatra-light.duckdns.org/admin` and enter the key. The key is kept in `sessionStorage` for that browser tab only.

What the admin page can do:

- See account count, Pro count, AI readings today and feedback totals.
- Search accounts by email, name, plan or tenant.
- Switch an account between Free and Pro (for support, refunds and testing).
- Switch an account role between `client` and `astrologer`.
- Read recent thumbs up / down ratings with the model name, account email and time. Question and answer text are not stored with feedback.

Admin endpoints (all require the `X-Admin-Key` header):

- `GET /admin/overview`
- `GET /admin/users?tenant_id=&limit=`
- `POST /admin/users/{user_id}/tier` with `{"tier": "pro" | "free", "tenant_id": "default"}`
- `POST /admin/users/{user_id}/role` with `{"role": "client" | "astrologer", "tenant_id": "default"}`
- `GET /admin/feedback?tenant_id=&limit=`

Manual change from the server shell if needed:

```
sqlite3 data/nakshatra.db "UPDATE users SET tier='pro' WHERE email='user@example.com';"
```

## 3. Password reset email

The forgot-password flow needs an SMTP mailbox. Set:

- `SMTP_HOST`: for example `smtp.gmail.com` or your email provider's SMTP host.
- `SMTP_PORT`: `587` (STARTTLS) or `465` (SSL).
- `SMTP_USER`: SMTP username.
- `SMTP_PASSWORD`: SMTP password or app password.
- `SMTP_FROM`: sender line, for example `Nakshatra <no-reply@your-domain>`.
- `SMTP_STARTTLS`: `true` by default. Set `false` if your server does not use STARTTLS.
- `APP_BASE_URL`: public site URL used in the reset link. Default `https://nakshatra-light.duckdns.org`.

Without `SMTP_HOST` and `SMTP_FROM`, `/auth/password/forgot` returns 503 and the dialog says password reset email is not set up yet.

Reset links are single use, expire after 30 minutes, and replace older links for the same account. The link token is stored only as a SHA-256 hash.

## 4. Feedback

`POST /feedback` stores `{message_id, rating, model?, comment?}`. `DELETE /feedback/{message_id}` removes it when the user clicks the same thumb again. The consult page sends the call on each thumb click.

## 5. Local check commands

```
# Backend
.venv311/bin/python -m pytest tests/test_billing_api.py tests/test_admin_api.py tests/test_password_reset.py tests/test_privacy.py -q
.venv311/bin/ruff check nakshatra/ tests/
.venv311/bin/mypy nakshatra/

# Frontend
cd web && npm run build
```
