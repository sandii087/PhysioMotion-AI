# Test report

_Last updated: 2026-12-18_

## Latest locally verified commands (upgrade working tree)

| Command | Result | Notes |
|---|---|---|
| `npm run lint` | **Pass** | ESLint 10.17.0; 0 errors/warnings. |
| `npm run typecheck` | **Pass** | TypeScript strict check including app, components, lib and e2e. |
| `npm test` | **Pass** | 8 files, 40 tests (Vitest 5.1.2, ~0.3s): anatomy catalog (7), anatomy motions (5), anatomy viewer tools (5), anatomy viewer state reducer (6), movement catalog/search (5), flashcard scheduling (4), rate limiter (2), AI request validation (6). |
| `npm run test:e2e` | **Pass** | 35 passed, 1 skipped (36 cases; desktop Chromium skips the mobile-navigation-only test, Pixel 7 mobile passes it). Runtime ~51s. |
| `npm run build` | **Pass** | Next.js 16.5.3 production build; 18 app routes compile (all dynamic/server-rendered) plus proxy. |
| `npm audit` | **Pass** | 0 vulnerabilities. |
| `npm run db:validate` | **Pass** | PGlite applies 3 local migrations; 27 public tables all have RLS; public/student/admin, cross-user, answer-key, score-setting, assistant-message and Auth-trigger profile-role bootstrap boundaries verified. Not a full Supabase stack/pgTAP test. |
| `npm run verify:integrations` | **Pass** | 6/6: env presence (5/5 required), Supabase Auth health `HTTP 200`, `movements` public read `HTTP 200` (0 rows), anonymous reads on `learning_events`/`study_plans`/`profiles` denied (`HTTP 401`). |
| `npm run verify:integrations -- --live` | **Pass (earlier 2026-12-18)** | 8/8 including minimal live Gemini (`gemini-3.5-flash-lite`, `READY`) and CortexOne Rival A2A (`completed`, `READY`) probes. Not rerun during the final upgrade test pass to avoid extra external AI calls; adapters/endpoints unchanged, prompt changed (see coverage gap below). |
| Secret scan | **Pass** | 107 project source/public files + 27 `.next/static` files checked for actual values of all 5 configured environment variables: 0 matches. `.env.local` ignored/untracked, mode `0600`. |

## Browser test coverage (`e2e/learning-flow.spec.ts`)

Playwright runs an isolated project-owned Next dev server on
`127.0.0.1:3107` with `reuseExistingServer: false`, across desktop Chromium
and mobile Pixel 7. 18 scenarios × 2 projects = 36 cases; the mobile-drawer
scenario is skipped on desktop by design (1 skipped).

- **Dashboard:** hero heading, licensed anatomy studio viewer, explore-library
  and anatomy-lab links, draft-status and not-medical-advice notices.
- **Automated accessibility (Axe, `@axe-core/playwright`):** zero critical or
  serious violations on dashboard light, dashboard dark (after theme toggle),
  movement library, anatomy lab, login and register.
- **Keyboard shortcut:** Ctrl+K on the dashboard routes to `/library`
  (retried to tolerate hydration timing).
- **Library search:** "palm up" surfaces "Forearm supination" and excludes
  "Forearm pronation".
- **Movement detail:** `/movements/knee-extension` shows its specific h1,
  draft illustration viewer, no desktop side panel duplication, playback dock,
  source-checked-unreviewed and not-measured-ROM notices, Z-Anatomy /
  BodyParts3D attribution and license link.
- **All 8 motion slugs (server HTML):** 200 responses each include their own
  movement-specific draft description, draft notice, ROM limitation note,
  Z-Anatomy / BodyParts3D credit and `/licenses/anatomy-license.txt` link.
- **Detail viewer interactions:** starts in combined "Bones + muscles" mode;
  timeline slider visible at 0 and scrubs to 40; Play → Pause → Play controls
  work; switches to Skeleton mode; switches to Side view (`aria-pressed`);
  Compare toggle shows opposing/reverse-phase description; labels toggle
  flips `aria-pressed`.
- **Anatomy lab:** heading, "151 structures", viewer region; X-ray layers mode
  pill becomes "Transparent"; structure search "deltoid" selects "Deltoid
  (left)" with shoulder-related draft description; advanced joint focus "Right
  knee" sets mode pill "Joint focus"; motion select "Shoulder flexion" shows
  timeline and "Compare: Shoulder extension"; license file request returns 200
  containing BodyParts3D and CC BY-SA.
- **Quizzes & viva practice:** page renders h1 and explicit "not implemented
  yet" / "not yet available" wording.
- **Guest redirects:** `/study`, `/flashcards`, `/tutor`, `/account` and
  `/progress` each redirect to `/login?next=<encoded path>` with sign-in
  heading.
- **Auth pages:** login and register fields/buttons/links present plus Axe
  scans; failed/incomplete `/auth/callback` redirects to
  `/login?error=auth_callback_failed` with alert message.
- **API auth gates:** unauthenticated `POST /api/ai/chat` and
  `POST /api/learning-events` return 401 JSON errors.
- **Mobile navigation (Pixel 7):** opens "Mobile navigation" drawer, clicks
  "Movement library", lands on `/library` with library heading.

## Local visual inspection

Screenshots captured from the local dev server at desktop, tablet and mobile
viewports were inspected during the upgrade:

- Home dashboard: desktop light (hero, mid sections), desktop dark mode,
  mobile top.
- Movement library: desktop, mobile non-drawer and mobile navigation drawer.
- Movement detail (`/movements/shoulder-abduction`): desktop, tablet, mobile
  normal play, mobile compare; layout/model framing verified after coordinate
  and mobile camera fixes.
- 3D anatomy lab: desktop normal, desktop compare, mobile normal, mobile
  compare; model fits above dock with zero horizontal overflow and mode/search
  interactions captured.
- Login desktop; register desktop/mobile, forgot-password mobile; quizzes &
  viva practice desktop; home tablet; 404 not-found desktop.

**Limits:** signed-in pages (`/tutor`, `/study`, `/flashcards`, `/progress`,
`/account`) could not be visually inspected in a signed-in session because no
confirmed hosted account exists. Full-page screenshots of WebGL pages can
time out under headless SwiftShader; viewport screenshots and readiness waits
(`.anatomy-viewer[data-ready="true"]`) were used instead.

## Production smoke checks (post-upgrade deployment)

Deployment `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` (commit `6840de8`, containing the
upgrade code from `a8d38ae`) reached Ready and was aliased to
<https://physiomotion-ai-nine.vercel.app> on 2026-12-18. Live checks:

| Check | Result |
|---|---|
| `GET /`, `/library`, `/anatomy`, `/quiz-viva`, `/login`, `/register`, `/forgot-password` | **200** |
| `GET /movements/knee-extension`, `/movements/shoulder-abduction` | **200**; each contains `.anatomy-viewer` markup, draft illustration/not-measured-ROM notices, Z-Anatomy / BodyParts3D attribution and `/licenses/anatomy-license.txt` link |
| `/` and `/anatomy` content markers | **Pass** — "Understand the structure" hero, "151 licensed structures"/"151 structures", "Curated licensed geometry" heading, CC BY-SA 4.0 and license link |
| `/quiz-viva` content markers | **Pass** — h1 and explicit "not implemented yet" wording |
| `GET /study`, `/flashcards`, `/tutor`, `/account`, `/progress` (guest) | **307** → `/login?next=%2F<path>` |
| `GET /auth/callback` (no params) | **307** → `/login?error=auth_callback_failed` |
| `GET /reset-password` (guest) | **200** with Next.js streamed redirect (`<meta http-equiv="refresh" content="1;url=/forgot-password">` / `NEXT_REDIRECT`) to `/forgot-password`; no reset form rendered |
| `POST /api/ai/chat`, `POST /api/learning-events` (unauthenticated) | **401** JSON — "Sign in to use the AI study partner." / "Sign in to record learning activity." |
| `GET /models/anatomy.glb` | **200**, `model/gltf-binary`, 5,401,212 bytes, SHA-256 `455f3740d4b6eb9945084227a371e1137c4329bd2031403972a4cb4ed7014195` (matches local asset) |
| `GET /models/anatomy-manifest.json` | **200**, 151 structures, 239,804 triangles, 0 missing |
| `GET /licenses/anatomy-license.txt` | **200**, contains BodyParts3D, Z-Anatomy and CC BY-SA 4.0 |
| Production static asset secret scan | **Pass** — 17 referenced `/_next/static` JS/CSS assets across public pages, 5 configured env values, 0 matches |

Not covered live: signed-in flow, auth email links, authenticated AI requests
(see coverage limits below). Details in `DEPLOYMENT.md`.

## Prior production smoke checks (commit `c9a2fd4`, superseded)

The pre-upgrade deployment at <https://physiomotion-ai-nine.vercel.app>
(`dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL`, commit `c9a2fd4`) returned 200 for public
routes, 307 guest redirects for protected routes, 401 JSON for unauthenticated
AI/learning-event APIs, and 0 secret matches in client assets.

## Hosted Supabase checks (read-only, earlier on 2026-12-18)

- `list_migrations`: 3 applied migrations.
- SQL catalog: 27 public tables, 27 with RLS enabled; row counts 0 for auth and
  application tables.
- `GET /auth/v1/settings`: email provider enabled, signup enabled,
  `mailer_autoconfirm: false`.
- Security advisors: 2 WARN findings for platform helper
  `public.rls_auto_enable()` executable by `anon`/`authenticated`; recorded as
  open remediation, not changed because hosted MCP is read-only.

## Environment and coverage limits

- No confirmed hosted auth user/inbox was available. Therefore browser tests
  cover guest states only; signed-in server components/actions, persistence,
  and authenticated `/api/ai/chat` for Gemini and Rival (including AI viewer
  tool commands) are **not verified end-to-end**.
- Production confirmation/reset email links were not sent/received; Supabase
  Auth production redirect URL configuration still needs owner verification.
- PGlite uses a disposable PostgreSQL-compatible database with mocked
  `auth.uid()`/`auth.users`; it is not a substitute for the full Supabase stack
  or pgTAP. Docker/psql are not installed.
- R3F emits an upstream `THREE.Clock` deprecation warning during `next dev`;
  viewer functionality and tests pass.
- No anatomy/motion content has source-checked review or qualified clinical
  review; anatomy geometry license/attribution is documented (CC BY-SA 4.0).
- Provider availability indicators in `/tutor` reflect server environment
  configuration presence only; they are not live provider health checks.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is designed for client use; RLS and
  grants restrict rows. Server-only provider credentials are absent from
  client bundles per the secret scan.

## Payment integration checkpoint (2026-12-18)

New local checks (all passing):

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass |
| `npx eslint .` | Pass |
| `npx vitest run` | 77 tests / 15 files passed (was 40/8) |
| `node scripts/validate-migrations.mjs` | Pass — 4 migrations, 31 RLS-protected tables |
| `node scripts/verify-razorpay.mjs` | Structural checks pass; plan API lookup blocked (malformed `RAZORPAY_KEY_ID`) |
| Secret exposure scan (source + built client assets) | 0 matches for configured env values (re-run after next build) |

Payment unit tests (35): config/plan registry/integer-cent pricing, formatUsd display, isPaymentProcessingEnabled gate,
`isPaymentProcessingEnabled` gate (PAYMENTS_ENABLED=true required for real
payments; RAZORPAY_ALLOW_TEST_MODE=true required for Test Mode),
webhook signature verification (valid/tampered/missing/stale), event
name/id extraction, event classification, dedupe, subscription registry
activation/cancellation, Razorpay client with injected fetch (success
and HTTP error).

Known limitations (not verified):

- Razorpay API plan verification (currency, amount, interval) is blocked
  by the malformed `RAZORPAY_KEY_ID` in `.env.local`; see
  `PAYMENT_SETUP.md`.
- `RAZORPAY_WEBHOOK_SECRET` not set; webhook endpoint returns 503 until
  set.
- Webhook event persistence in Supabase (service-role wiring) and live
  plan/subscription API verification are pending owner actions.

## Payment corrections verification (2026-12-18)

| Check | Result |
|---|---|
| `node scripts/verify-razorpay.mjs` | **51/51 checks passed** — env separation (PAYMENTS_ENABLED=false, test-mode key id, no live key), plan list (6 plans visible, no duplicates), and all six plans against the official schema: `interval=1`, `period` monthly/yearly, `item.amount` in integer cents (999/9900/1999/19900/9900/99900), `item.currency=USD`, configured id match |
| `npx tsc --noEmit` | Pass |
| `npx eslint .` | Pass |
| `npx vitest run` | 77 tests / 15 files passed (was 40/8) |
| `node scripts/validate-migrations.mjs` | Pass — 4 migrations, 31 RLS-protected tables |
| `npx next build` | Pass — includes `/api/payments/create-subscription`, `/api/payments/webhook`, `/api/payments/status` |

Payment security corrections covered by tests:

- Integer-cent pricing only; `formatUsd` for display (raw cents never shown).
- `create-subscription` verifies the Razorpay plan (id, cents, USD, interval 1, period) before creating a subscription; new subscriptions register as `pending`.
- Access is granted only via verified activation events (`subscription.active`, `payment.captured`) and only when the event payload matches the registered plan id, payment amount (cents) and currency (USD).
- Webhook dedupe is persistent via `lib/payments/webhook-store.ts` (in-process by default; `public.webhook_events` table when `SUPABASE_SERVICE_ROLE_KEY` + Supabase URL are configured). Duplicate event ids return `duplicate` and are never reprocessed.
- Webhook signature verification: hex HMAC-SHA256 over the exact raw body (official Razorpay `X-Razorpay-Signature`); legacy `t=…,v1=…` rejected; no timestamp tolerance.
- `PAYMENTS_ENABLED=false` still required for real payments; Test Mode requires `RAZORPAY_ALLOW_TEST_MODE=true`.

Still not verified (owner actions): webhook delivery via dashboard test events, `RAZORPAY_WEBHOOK_SECRET` setup, and Supabase-backed dedupe/entitlement persistence.

## Pricing page checkpoint (2026-12-18)

- New `/pricing` page renders configured Razorpay plans with USD prices
  via `formatUsd` (integer cents only internally; raw cent values are never
  displayed as dollar prices).
- Verified by unit test that display prices match the master prompt USD
  prices (9.99, 99.00, 19.99, 199.00, 99.00, 999.00).
- Live payments remain disabled (`PAYMENTS_ENABLED=false`).


## Continuation checkpoint (2026-12-18, post-dc9bf5b)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass |
| `npx eslint .` | Pass |
| `npx vitest run` | 83 tests / 16 files passed |

New coverage:
- `lib/entitlements.test.ts`: owner allowlist (email/id), administrator role, tier mapping, free default.
- Existing payment tests remain passing.

Manual/blocked:
- `/owner` dashboard verified by code inspection only (requires authenticated owner session).
- Pricing checkout CTA requires `PAYMENTS_ENABLED=true` or explicit Test Mode opt-in + configured webhook/storage for full flow; in current config it returns the server's disabled/not-configured error as designed.
- No browser E2E added for owner dashboard (no confirmed owner session).

## Agentic upgrade checkpoint (2026-12-21)

| Check | Result |
|---|---|
| `eslint .` | Pass (0 errors) |
| `tsc --noEmit` | Pass |
| `vitest run` | Pass — 121 tests / 23 files (14 new: router, workflow, tools API validation, knowledge retrieval/dedup, viewer allowlist boundary, trace redaction/evaluation/export) |
| `node scripts/validate-migrations.mjs` | Pass — 6 local migrations (incl. new `agent_traces`), 33 RLS-protected tables, PGlite |
| `node scripts/validate-movement-records.mjs` | Pass — 31 records, 0 errors |
| `next build` | Pass — new `/api/ai/tools` route present; 27 routes total |
| `node scripts/verify-integrations.mjs` | Pass — 6/6 read-only probes |
| Local `next start` smoke | `POST /api/ai/tools` and `/api/ai/chat` unauthenticated → 401 JSON |
| Rival MCP reads/writes | Sub-agent creation (5), knowledge add (1), workflow draft creation (5, `graph: null`, inactive) verified by re-read; **no agent/workflow runs executed** |
| Supabase MCP reads | Tables/migrations/issues verified; aggregates confirm 2 Gemini-only AI usage events and 0 hosted movement rows |

Not run: Playwright e2e (previous 35 passed + 1 skip baseline stands; UI change is copy-only), live Gemini/Rival probes (quota/balance), hosted migrations. Signed-in Rival-selected chat remains unverified. Details: `AGENTIC_UPGRADE_REPORT.md`.

Deployment (2026-12-21): commit `0057664` deployed to Vercel Production
(`physiomotion-3b0z5e8f4-keeponn87-7349.vercel.app`). Live smoke passed:
`/` `/library` `/anatomy` 200, `/tutor` guest 307, unauthenticated
`POST /api/ai/tools` + `/api/ai/chat` 401 JSON.

## Functional Rival continuation checks (2026-12-21)

| Check | Result |
|---|---|
| `eslint .` / `tsc --noEmit` | Pass |
| `vitest run` | Pass — 126 tests / 23 files (new: tool-key validation, machine-auth exclusion, activity header round-trip, full deterministic student journey, 51-movement catalog) |
| `next build` | Pass |
| `validate-migrations` / record validation | Pass (6 migrations / 33 RLS tables; 43 pipeline records) |
| Local machine-auth smoke (`next start` + env key) | no auth 401; wrong key 401; valid key catalog tool 200; valid key progress tool 403 |
| Rival A2A probe (approved) | HTTP 200; run `a2a/success`, 48 tokens, 1,462 ms |
| Rival workflow run (approved) | Movement Learning run `7a3e465e...` **succeeded**, total_cost 0; then **published v0.1.0** (org visibility, validation passed) |
| Rival delegation chat (approved) | MCQ returned; run record: tool_call_count 5 (sub-agents), 0 errors |
| Rival balance before/after | $0.9999918937 → $0.9999918937 (measured change $0.00) |
| Supabase MCP hosted check | `agent_traces` absent (32 tables); no hosted writes made |

Not done: runs/publishes for the other four workflows (need per-workflow approval), Rival function creation (MCP multipart blocker), signed-in deployed-site Rival chat (no test session).

Deployment (2026-12-21, second session): commit `0fa2279` -> Vercel Production
`physiomotion-6yd63lt1y-keeponn87-7349.vercel.app`. Live smoke recorded in
`AGENTIC_UPGRADE_REPORT.md` continuation section.
