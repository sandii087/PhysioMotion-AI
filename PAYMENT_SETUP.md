# Payment setup (Razorpay Test Mode) — PhysioMotion AI

_Last updated: 2026-12-18_

This document records the Razorpay Test Mode configuration verification, the
implemented payment integration code, and the exact manual steps still
required from the owner. It does not claim that real payments, webhooks or
settlement are configured or verified.

## Confirmed owner configuration (as reported)

- Merchant account created; website approved in Razorpay.
- International payments enabled; recurring card payments activated.
- Six USD subscription plans created in Test Mode.
- Owner's SBI bank account confirmed in Live Mode.
- Razorpay dashboard returned to Test Mode.

Plan IDs and prices (owner-confirmed, from the master requirements):

| Plan | Plan ID | Price | Interval |
|---|---|---|---|
| Premium Monthly | `plan_UDRVcegfiBaSbW` | USD 9.99 | 1 month |
| Premium Annual | `plan_UDRaxcZtqtaKUF` | USD 99 | 1 year |
| Professional Monthly | `plan_UDRbmYRN8f9Obj` | USD 19.99 | 1 month |
| Professional Annual | `plan_UDRcOTs5BsHBZc` | USD 199 | 1 year |
| Institutional Monthly | `plan_UDRdDbZFbAjrtn` | USD 99 | 1 month |
| Institutional Annual | `plan_UDRdpWrqfPXcZ0` | USD 999 | 1 year |

## Environment variables

Server-only. `.env.example` contains placeholders only; `.env.local` is
git-ignored and never printed or committed.

- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — test-mode credentials.
- `RAZORPAY_PREMIUM_MONTHLY_PLAN_ID`, `RAZORPAY_PREMIUM_ANNUAL_PLAN_ID`,
  `RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID`,
  `RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID`, `RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID`,
  `RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID` — the six plan IDs above.
- `RAZORPAY_WEBHOOK_SECRET` — webhook signature secret (not yet set).
- `PAYMENTS_ENABLED` — must remain `false` for real customer payments.
- `RAZORPAY_ALLOW_TEST_MODE` — explicit opt-in required for Test Mode
  subscriptions; test-mode keys alone are not sufficient.

## Verification results (2026-12-18, local)

`node scripts/verify-razorpay.mjs` (or `npm run verify:razorpay`) performs
safe read-only checks and never prints credentials.

Passed:

- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and all six plan IDs are present
  in `.env.local`.
- `PAYMENTS_ENABLED=false` (real payments disabled).
- `RAZORPAY_WEBHOOK_SECRET` not configured (expected until owner adds it).
- Exactly six plan IDs configured (no duplicates).

Blocked (owner action required):

- The stored `RAZORPAY_KEY_ID` does not match Razorpay's test-mode key id
  format (`rzp_test_...`). API plan lookup therefore returns HTTP 401 for
  every plan. Re-enter the correct test-mode public API key id in
  `.env.local` (the secret is already present) and re-run the script.

API verification of each plan (currency USD, amount and interval) is
therefore still pending until the key id is corrected. The expected values
are enforced in code by `lib/payments/config.ts`.

## Implemented payment code (server-side only)

- `lib/payments/config.ts` — env loading, plan registry (owner-confirmed
  USD amounts and 1/12-month intervals), test-mode detection and the
  explicit `RAZORPAY_ALLOW_TEST_MODE` gate.
- `lib/payments/razorpay.ts` — minimal Razorpay REST client (Basic auth,
  fetch-based; no SDK dependency) for subscription creation and lookups.
- `lib/payments/webhook.ts` — webhook signature verification (HMAC-SHA256
  over `t=<ts>.rawBody`, 10-minute timestamp tolerance, timing-safe
  comparison), event name/id extraction and dedupe helper.
- `lib/payments/subscriptions.ts` — subscription registry used to activate
  entitlements from verified webhook events.
- Routes: `POST /api/payments/create-subscription`,
  `POST /api/payments/webhook`, `GET /api/payments/status`.
- Migration: `supabase/migrations/20261218120000_payment_subscriptions.sql`
  (local validation passes: 31 RLS-protected tables). It creates
  `public.payment_plans`, `public.user_subscriptions`,
  `public.payment_transactions` and `public.webhook_events`, registers the
  six plan IDs, and gives `service_role` access. Client RLS only allows a
  user to read their own subscription row.

Gating rules:

- Real payments require `PAYMENTS_ENABLED=true`.
- Test Mode subscriptions require a test-mode key id plus
  `RAZORPAY_ALLOW_TEST_MODE=true`. Test Mode never grants real production
  privileges; live and test records are kept separate.
- The webhook requires `RAZORPAY_WEBHOOK_SECRET`; requests without a valid
  signature are rejected with 401.
- Duplicate webhook events (same event id) are acknowledged as
  `duplicate` without reprocessing.

## Exact Razorpay dashboard instructions (webhook)

1. In the Razorpay dashboard, open **Settings → Webhooks** (or
   **Integrations → Webhooks**).
2. Add a webhook with the endpoint URL:
   `https://physiomotion-ai-nine.vercel.app/api/payments/webhook`
   (derive from `NEXT_PUBLIC_SITE_URL` on the deployment; do not hardcode
   locally).
3. Create a new secret and copy it into `RAZORPAY_WEBHOOK_SECRET` in
   `.env.local` (mode 0600, git-ignored).
4. Subscribe to these event types (minimum set):
   - `subscription.created`
   - `subscription.updated`
   - `subscription.activated`
   - `subscription.charged`
   - `subscription.cancelled`
   - `payment.captured`
   - `payment.failed`
   - `payment.refunded`
5. Use the test-mode key pair from `.env.local` for dashboard test events.
   The static payment link (`https://razorpay.me/@sandii087`) is not used
   for subscription verification.
6. Razorpay retries failed deliveries (typically 5 times with backoff).
   The endpoint must be idempotent: signature verification happens first,
   then duplicate event ids are ignored. Verify processing by checking the
   webhook event is acknowledged with `status: ok` (or `duplicate` for
   retries) and by subscription status in `/api/payments/status`.

This configuration is not complete until the webhook secret is set and a
test event is delivered and processed.

## Owner required actions

1. Re-enter the correct test-mode key id in `.env.local`
   (`RAZORPAY_KEY_ID` must start with `rzp_test_`), then run
   `npm run verify:razorpay` to confirm all six plans (currency USD,
   amount and interval).
2. Set `RAZORPAY_WEBHOOK_SECRET` in `.env.local` (and in the Vercel
   environment for the production deployment).
3. Set `RAZORPAY_ALLOW_TEST_MODE=true` in `.env.local` only for authorized
   test users; do not enable it for the production deployment.
4. Apply the payment migration to the hosted Supabase project only when
   the owner authorizes hosted write access.
5. Provide a server-side Supabase service credential (or equivalent) if
   webhook event/subscription persistence is required; the current code
   keeps the registry in-process.

## Non-goals (do not enable without approval)

- Live keys, live plans, real charges, or bank account changes.
- Settlement configuration or third-party settlement accounts.

## Settlement (owner verification required)

Settlement (bank account, currency conversion, processing fees, GST and
applicable charges) is handled by Razorpay for the merchant account the
owner confirmed (SBI bank account in Live Mode). The application code
never stores banking information and does not configure settlement
accounts. Settlement status for real revenue must be read from the
owner's Razorpay merchant account/dashboard; no settlement data is
fabricated in this repository.

## Payment security corrections (2026-12-18)

- Internal pricing uses integer cents only
  (`lib/payments/config.ts`: 999, 9900, 1999, 19900, 9900, 99900).
  Display always goes through `formatUsd`, so raw cent values are never
  shown as dollar prices.
- `POST /api/payments/create-subscription` verifies the Razorpay plan
  against the server configuration before creating a subscription
  (plan id, `item.amount` cents, `item.currency = USD`, `interval = 1`,
  matching `period`), then registers the subscription as **pending**.
- Webhook signature verification now follows the official Razorpay
  scheme: the `X-Razorpay-Signature` header contains the hex
  HMAC-SHA256 of the exact raw request body (key = webhook secret).
  The legacy `t=<ts>,v1=<hex>` format is rejected, and there is no
  timestamp tolerance check.
- Event handling uses official Razorpay subscription/payment event
  names. Activation is limited to `subscription.activated`,
  `subscription.charged` and `payment.captured`, and requires verified
  payment evidence: the event payload must contain a payment with
  `status = "captured"` (currency USD, amount equal to the plan's
  integer cents) plus a matching subscription `plan_id`. Without that
  evidence the subscription stays pending and no paid access is
  granted. `subscription.created`, `subscription.updated`,
  `subscription.authenticated`, `payment.failed` and unknown events do
  not change access. `subscription.cancelled` deactivates.
- Webhook deduplication is persistent via
  `lib/payments/webhook-store.ts`. The default store is in-process;
  if `SUPABASE_SERVICE_ROLE_KEY` (and a Supabase URL) are configured,
  the `public.webhook_events` table is used (upsert on
  `provider_event_id`). Duplicate event ids are acknowledged as
  `duplicate` and never reprocessed.
- Subscription storage is persistent via
  `lib/payments/subscription-store.ts` (backed by
  `public.user_subscriptions`, keyed on
  `razorpay_subscription_id`). As with webhook dedupe, production
  payment processing (`PAYMENTS_ENABLED=true`) requires
  `SUPABASE_SERVICE_ROLE_KEY` and a Supabase URL; silent in-memory
  fallback is rejected in that case.

## Razorpay verification result (2026-12-18)

`node scripts/verify-razorpay.mjs` now validates the official plan
schema: `interval === 1`, `period` monthly/yearly, `item.amount` in
integer cents (999/9900/1999/19900/9900/99900) and `item.currency =
USD`, for all six existing plans (no duplicates created). Result:
**51/51 checks passed**.
