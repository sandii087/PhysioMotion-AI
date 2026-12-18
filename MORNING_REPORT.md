# Morning report — PhysioMotion AI

_Date: 2026-12-18 (IST)_

## Snapshot

| Item | Status |
|---|---|
| Live production URL | <https://physiomotion-ai-nine.vercel.app> |
| GitHub repository | <https://github.com/sandii087/PhysioMotion-AI> (private, `main`) |
| Deployed code commit | `c9a2fd4` — `feat: add Supabase auth, AI study partner, practice tools and conceptual previews` |
| Vercel deployment | Production, `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL` (`physiomotion-b92e896be-keeponn87-7349.vercel.app`), status Ready |
| Product status | Clearly labeled educational prototype. Core guest + signed-in application code is implemented and deployed, but a full signed-in flow (sign-up confirmation → session → persistence → authenticated AI route) has **not** been verified end-to-end. |

## Completed features

- **Movement learning library:** 8 draft movement terms with search by everyday synonyms, movement detail pages, draft/source-pending notices, and links to related terms and practice tools.
- **Movement-specific concept viewer:** every draft term has its own procedural schematic joint motion (not a generic rig) with orbit/zoom, front/side view toggle, play/pause, timeline scrub, speed (0.5×/1×/1.5×), reset, and fullscreen. All previews are labeled conceptual/unreviewed.
- **Supabase Auth:** sign in, register, forgot password, reset password, email-confirmation callback route, cookie-based SSR session refresh in `proxy.ts`, protected-route redirects (`/study`, `/flashcards`, `/tutor`, `/account`), guest-only auth pages, sign out, and profile/language/education settings on `/account`.
- **Practice tools (signed-in only):** study planner with plans/tasks/statuses, flashcard studio with creation/deletion/answer reveal and spaced review scheduling, learning-activity tracking (`view`, `animation_play`) with 30-minute deduplication, dashboard statistics and recent activity, and account summary.
- **AI study partner (`/tutor`):** server-only `/api/ai/chat` endpoint requiring a signed-in session with per-user in-memory rate limiting (12 requests/minute). Supports Google Gemini SSE streaming (default `gemini-3.5-flash-lite`) and CortexOne Rival A2A (`message/send`, A2A v0.3, blocking response), movement context, input validation, stop/new chat, and explicit educational/medical-safety guardrails. Chat transcripts are not persisted; they live in the browser tab and clear on refresh.
- **UI/quality:** auth-aware shell, responsive mobile navigation, dark/light theme, skip link, added styles for all new pages/panels/forms, unit tests, expanded Playwright + Axe coverage, migration validator, and `npm run verify:integrations` probe script.
- **Production deployment:** Vercel Production deployment is live and publicly reachable; protected routes and APIs were smoke-tested against the production URL.

## Supabase results

Verified with read-only Supabase MCP calls and `npm run verify:integrations`:

- **Applied hosted migrations (3):**
  - `20261217215333` — `foundation`
  - `20261217215619` — `harden_content_policies_and_fk_indexes`
  - `20261217220002` — `auth_profile_bootstrap`
- **Hosted schema:** 27 public tables, **27 with RLS enabled**; all hosted public tables currently contain 0 rows (`profiles`, `movements`, `study_plans`, `flashcards`, `learning_events`, `ai_messages`, etc.); `auth.users` has 0 rows.
- **Auth settings (`GET /auth/v1/settings`):** email provider enabled, sign-ups enabled, `mailer_autoconfirm: false` (email confirmation is required).
- **Anonymous REST probes:** `movements` returns `HTTP 200` with 0 rows; owner-scoped `learning_events`, `study_plans`, and `profiles` return `HTTP 401` (anonymous access denied).
- **Local validation (`npm run db:validate`):** 3 local migrations applied in disposable PGlite; 27 RLS-protected tables and public/student/admin/owner/answer-key/assistant-message boundaries pass.
- **Security advisor:** 2 WARN findings for the platform-managed `public.rls_auto_enable()` `SECURITY DEFINER` event-trigger helper executable by `anon`/`authenticated`. It is not created by this app's migrations; remediation requires revoking execute in a future hosted migration (not applied because hosted MCP is read-only).
- **Blockers / unverified:**
  - No confirmed user account or inbox was available, so sign-up confirmation, sign-in, password reset, protected pages with a real session, and persistence server actions were not verified against hosted Supabase end-to-end.
  - Production auth email links (`https://physiomotion-ai-nine.vercel.app/auth/callback`) still need to be added/verified in Supabase Auth URL configuration; otherwise confirmation/reset emails may fall back to the project Site URL.
  - No service-role key is configured; assistant-message persistence is therefore unavailable and intentionally not implemented in the app.
  - Hosted migration versions differ from local migration filenames (e.g. hosted `20261217215333` vs local `20261217212651_foundation.sql`); do not run `supabase db push` before reconciling migration history.

## Rival results

- **Implemented:** server-only `lib/ai/rival.ts` adapter using the verified legacy A2A contract: JSON-RPC 2.0 `message/send` with `A2A-Version: 0.3` and `Authorization: Bearer <RIVAL_API_KEY>`, endpoint allowlisted to HTTPS host `cortexone-api.rival.io`, 45s timeout, reply extraction from `result.artifacts[].parts[].text` with history fallback, error mapping, and 12,000-character reply cap. Rival replies are returned blocking (`text/plain`), not streamed.
- **Live verification:** `npm run verify:integrations -- --live` returned `HTTP 200`, task state `completed`, reply `"READY"`.
- **Earlier protocol finding:** A2A v1.0 `SendMessage` was rejected with JSON-RPC `-32700`; the working endpoint uses A2A v0.3 `message/send`.
- **Not verified end-to-end through the app route:** `/api/ai/chat` with `provider: "rival"` is behind the auth/rate-limit gate and was not called with a signed-in session; the live script verifies the endpoint and credential contract with the same request shape.
- **Terms/limits:** Rival plan quota, rate limits, data-retention terms, and billing remain to be confirmed in the owner's Rival account. No tool execution or broad data access is exposed to the agent.

## Gemini results

- **Implemented:** server-only `lib/ai/gemini.ts` streaming adapter calling `models/<model>:streamGenerateContent?alt=sse` with `x-goog-api-key`; default model `gemini-3.5-flash-lite` (overridable with `GEMINI_MODEL`), `maxOutputTokens: 900`, 45s timeout, SSE parsing, safety-block handling, and error mapping.
- **Live verification:** `npm run verify:integrations -- --live` returned `HTTP 200`, 2 SSE chunks, `totalTokenCount: 9`, reply `"READY"` (minimal test prompt with `maxOutputTokens: 24`).
- **Not verified end-to-end through the app route:** `/api/ai/chat` with `provider: "gemini"` was not called with a signed-in session because no confirmed account exists.
- **Limits:** free-tier key only; no paid tier or billing enabled. Actual quota/rate limits are controlled by Google AI Studio and should be checked before real traffic.

## Movement and animation counts

| Category | Count |
|---|---|
| Local starter vocabulary terms | 8 (all `contentStatus: "draft"`) |
| Source-verified / published movement records | 0 |
| Imported external movement records | 0 |
| Movement-specific conceptual schematic motions | 8 (`animationStatus: "conceptual-only"`) |
| Reviewed / clinically validated animations | 0 |
| Third-party anatomy models, textures, or motion assets | 0 |

No anatomy content is presented as reviewed or clinically validated. Conceptual geometry is a procedural joint sketch, not an anatomical model or measured range of motion.

## Actual test results

All commands below were run in this project on 2026-12-18:

| Command / check | Result |
|---|---|
| `npm run lint` | **Pass** (ESLint 10.17.0, 0 errors) |
| `npm run typecheck` | **Pass** |
| `npm test` | **Pass** — 5 files, 20 tests passed (movements, concept motions, flashcards, rate limit, AI request validation) |
| `npm run test:e2e` | **Pass** — 29 passed, 1 skipped (30 total; desktop Chromium skips the mobile-navigation-only test). Chromium desktop + Pixel 7; accessibility Axe scans on dashboard light/dark, library, login, register; viewer controls; protected-route redirects; API 401s. |
| `npm run db:validate` | **Pass** — 3 migrations, 27 RLS-protected tables, access boundaries verified in disposable PGlite |
| `npm run build` | **Pass** — Next.js 16.5.3 production build; all app routes compiled |
| `npm audit` | **Pass** — 0 vulnerabilities |
| `npm run verify:integrations` | **Pass** — 6/6 config + Auth health + RLS read probes |
| `npm run verify:integrations -- --live` | **Pass** — 8/8; includes minimal live Gemini and Rival calls |
| Production smoke checks | **Pass** — `/`, `/library`, `/login`, `/register`, `/forgot-password`, `/movements/knee-extension` return 200; `/study`, `/tutor`, `/flashcards`, `/account` return 307 to `/login?next=…`; `/reset-password` returns 307 to `/forgot-password`; unauthenticated `POST /api/ai/chat` and `POST /api/learning-events` return 401 with JSON errors; `/auth/callback` returns 307 to `/login?error=auth_callback_failed`; detail page contains movement-specific concept label and draft disclosure. |

Coverage gaps: no browser test of a signed-in session, no end-to-end AI chat request through `/api/ai/chat`, no production email confirmation/reset test, no local Docker/pgTAP Supabase stack test, and no clinical/anatomy review. R3F emits an upstream `THREE.Clock` deprecation warning during dev; viewer functionality and tests pass.

## Security verification

- `.env.local` exists with mode `0600`, is git-ignored, and is not tracked (`git ls-files .env.local` is empty). `.env.example` contains placeholders only.
- Secret scan (without printing values): actual values of all five configured environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`) were searched across 83 tracked files, the local Next.js client bundle, and 11 static JS/CSS assets fetched from the production site: **no leaks found**. The exact Rival agent endpoint path is not committed.
- Server-only modules (`server-only`) guard AI adapters and Supabase server helpers. `GEMINI_API_KEY`, `RIVAL_API_KEY`, and `RIVAL_AGENT_URL` are non-`NEXT_PUBLIC_` Vercel environment variables set for Development, Preview, and Production.
- `/api/ai/chat` and `/api/learning-events` verify the Supabase session via `auth.getUser()` before doing work and return `401` for unauthenticated requests; both have per-user in-memory rate limits (12/min chat, 60/min events) and input size/type validation.
- Server Actions derive the user from the session server-side and scope updates/deletes by `user_id`; RLS and least-privilege grants remain the database boundary.
- `safeNextPath` rejects non-leading-slash, protocol-relative (`//`), and `/\` redirect targets; auth callback only accepts known OTP types.
- No secrets or `.env.local` contents were written to documentation, commits, logs, or responses.

## Remaining requirements and blockers

1. **Signed-in end-to-end verification:** create/confirm a hosted test account (email inbox needed) and verify sign-in, account bootstrap (`profiles`/`user_roles` trigger), study planner, flashcards, learning-events, dashboard stats, account settings, and `/api/ai/chat` for both Gemini and Rival. Until then, these flows are implemented but unverified end-to-end.
2. **Supabase Auth redirect configuration:** add `https://physiomotion-ai-nine.vercel.app/auth/callback` (and the reset-password redirect flow) to Supabase Auth Redirect URLs / Site URL; otherwise production email links may not return to the deployment.
3. **Hosted security advisor remediation:** add a future migration revoking execute on `public.rls_auto_enable()` from `public`/`anon`/`authenticated` and apply it with authorized hosted write access.
4. **Shared rate limiting:** replace or front the in-memory limiter with a shared store (e.g., Upstash/Redis) or edge firewall before real traffic; the current limiter is per-instance and resets on cold start.
5. **AI message persistence:** requires a server-only path with a service-role credential (not configured); chat is currently session-only by design in this prototype.
6. **Content and clinical review:** 0 source-verified/published terms and 0 reviewed animations. Every term and schematic remains draft/unreviewed pending source/license review and qualified review.
7. **Vercel GitHub auto-deploy:** not connected; `vercel git connect` requires the Vercel account owner to add a GitHub Login Connection. Deployments are manual via Vercel CLI until then.
8. **Local Supabase stack/pgTAP:** unavailable here (no Docker/psql); PGlite validation is not a substitute for full Supabase integration tests.
9. **Migration history reconciliation:** hosted migration versions differ from local filenames; reconcile before any future `supabase db push`.

## Costs and limits

- **Vercel:** Hobby (free) plan; project is on Node.js 26.x. The production build reported ~2 minutes billable build duration (4 CPU-minutes at 2 vCPU) and no paid add-ons or plan changes were enabled. Hobby quotas/terms should be reviewed before real traffic; GitHub auto-deploy remains disconnected.
- **Supabase:** hosted project on its existing free-tier configuration; no paid add-ons, billing, or plan changes were made. 27 tables with RLS, 0 rows of application/auth data. Keep within free-tier limits (database size, egress, MAU, email sending).
- **Gemini:** free-tier API key only; minimal live verification used 9 tokens. Rate limits and model availability are set by Google AI Studio; no billing enabled.
- **CortexOne Rival:** live A2A call succeeded with the configured agent credential; account plan, quotas, and usage terms were not verified in the dashboard. No paid service was purchased or enabled.
- **Inference/usage guardrails in app:** auth required for both AI providers, per-user in-memory rate limit (12/min), 20-message session cap, 4,000 chars/message, 30,000 total chars, 900 Gemini output tokens, 45s provider timeouts, 64 KiB request body cap. No background jobs or scheduled tasks.
