# Local/dev test accounts

The audit uses four local-only personas. Never create test accounts on the
production site, and never commit real passwords. Passwords are generated
randomly and written only to `data/test-accounts.local.json` (git-ignored,
mode `0600`).

| Persona | How to use | Tier | Role |
| --- | --- | --- | --- |
| guest | No sign-in. Use a private browser window. AI quota is keyed by IP (`FREE_GUEST_AI_DAILY_LIMIT`, default 2/day). | guest | client |
| free user | Sign in with `free-test@nakshatra.test` from the local credentials file. | free | client |
| pro user | Sign in with `pro-test@nakshatra.test`. | pro (default 100 AI calls/day) | client |
| professional astrologer | Sign in with `astrologer-test@nakshatra.test`. | pro | astrologer |

## Setup (local/dev only)

1. Install the backend in a virtual environment (see the repo README).
2. Choose a local database path and a JWT secret for the dev backend:

   ```bash
   export AUTH_DB_PATH=data/nakshatra.db
   export AUTH_JWT_SECRET="$(openssl rand -hex 32)"   # local only; keep out of git
   ```

3. Seed the accounts:

   ```bash
   NAKSHATRA_ALLOW_TEST_SEED=1 AUTH_DB_PATH=data/nakshatra.db \
     .venv/bin/python scripts/seed_test_accounts.py
   ```

   The script refuses to run without `NAKSHATRA_ALLOW_TEST_SEED=1` and refuses
   database paths outside `data/` or `/tmp/`.

4. Start the backend with the **same** `AUTH_DB_PATH` and `AUTH_JWT_SECRET`
   (default port 8004; the web app proxies `/api/py/*` to it with `BACKEND_URL`).
5. Start the web app and sign in through the header's "Sign in" button using
   the email/password from `data/test-accounts.local.json`.

To rotate or reset the local test passwords, run the seed script again. It
updates the existing three accounts in place and rewrites the local file.

## What `role: astrologer` does today

The role is stored on the user record, returned by `/auth/me` and included in
the user payload, so local tests can verify the professional persona. Feature
gating that is specific to astrologers is not added in this pass (see the
audit PR's remaining issues).
