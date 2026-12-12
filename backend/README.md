# SajoPro FastAPI backend

This is a partial implementation of the December 12 guide and BRD v0.2. Run from the repository root with Python 3.14.

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements.txt
.venv/Scripts/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

GET /health/live checks the process only. GET /openapi.json lists the routes. No startup migrations, schema changes, automatic account creation or fallback credentials. The Next.js prototype still uses its demo store.

## Private configuration

Supply these variables to the backend process through the deployment secret manager. For local development Uvicorn accepts --env-file backend/.env.

- SALON_DATABASE_URL points to an existing salon database using a dedicated login with no ownership, role inheritance, superuser or BYPASSRLS privileges. Use TLS for Neon. Never use the workspace owner URL for the application. Grant schema usage and only the specific table privileges needed for enabled workflows. The API requires active row security on appointments. The test account grants are exclusively for disposable test databases.
- SALON_ISSUER and SALON_AUDIENCE identify the trusted access token issuer and this API.
- SALON_PUBLIC_KEY contains the RS256 PEM verification key. Escaped newlines are supported. Use a dedicated issuer and audience for API access tokens.

Send Authorization Bearer with a signed token containing sub, iss, aud, iat and exp. The issuer and subject must match an enabled salon.users record. All POST requests require a UUID Idempotency-Key. Retry the identical request with the same key. Retain api.changed outbox records through the retry window. The API does not accept cookies. Browser authentication, session storage, CSRF protection and a trusted same-origin gateway remain to be built before browser rollout.

## Scope

Use /api/v1/salons/{salon_id}/locations/{location_id} with tenant and branch UUIDs. The tenant and branch need active status and an active subscription, valid trial or allowed grace period. Assign permissions through tenant roles and scoped grants. A client-provided role has no authority.

- Linked customers can read services, hours and staff skills, quote a service, book a single staff member and cancel their own future zero-deposit reservation. Booking takes service_id, staff_id and an offset-aware starts_at. The quote is advisory. Prices and capacity are recalculated at booking.
- appointments.manage enables branch scheduling. queue.manage enables reception check-in with service_id and optional customer_id, listing and call-next. Staff assigned to the branch can start a called walk-in and complete their visit. Staff can request leave. leave.manage permits review of another worker's request.
- payments.cash permits a single-service walk-in checkout in a branch without tax policies. Use only with synthetic data until tax, receipts, settlement and refund rules are implemented. Do not enable in production.
- API mutations commit business records, audit and outbox together. The outbox worker is pending. Appointment check-in, multi-resource scheduling, guest links, memberships, stock, campaigns, reporting, administration, plan quotas, rate controls, monitoring and deployment remain incomplete.

## Verification

Run .venv/Scripts/python -m pytest backend and .venv/Scripts/ruff check backend. The database test requires a disposable, isolated loopback PostgreSQL instance with the repository database/schema SQL files applied in filename order, a postgres database, and local test access for postgres and qa_api. Set SALON_TEST_PORT only for this disposable instance. The fixture creates a login, grants test privileges and inserts synthetic records. Never point the test at a shared cluster or forwarded cloud port. Identity is overridden in the workflow test. A separate test exercises signed token verification.

