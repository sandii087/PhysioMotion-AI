# Test report

_Last updated: 2026-12-18_

## Latest verified commands

| Command | Result | Notes |
|---|---|---|
| `npm run lint` | **Pass** | ESLint 10.17.0; 0 errors. |
| `npm run typecheck` | **Pass** | TypeScript strict check including app, lib and e2e. |
| `npm test` | **Pass** | 5 files, 20 tests: movements (5), concept motions (3), flashcard scheduling (4), rate limiter (2), AI request validation (6). |
| `npm run test:e2e` | **Pass** | 29 passed, 1 skipped (desktop Chromium skips the mobile-navigation-only test). 30 total across desktop Chromium + Pixel 7 mobile. Runtime ~29s. |
| `npm run db:validate` | **Pass** | PGlite applies 3 local migrations; 27 public tables all have RLS; public/student/admin, cross-user, answer-key, score-setting, assistant-message and Auth-trigger profile-role bootstrap boundaries verified. Not a full Supabase stack/pgTAP test. |
| `npm run build` | **Pass** | Next.js 16.5.3 production build. All 15 app routes compile as dynamic/server-rendered plus proxy. |
| `npm audit` | **Pass** | 0 vulnerabilities. |
| `npm run verify:integrations` | **Pass** | 6/6: environment variable presence, Supabase Auth health `HTTP 200`, `movements` public read `HTTP 200` (0 rows), owner-scoped `learning_events`/`study_plans`/`profiles` denied to anonymous (`HTTP 401`). |
| `npm run verify:integrations -- --live` | **Pass** | 8/8 including the above plus minimal live Gemini and Rival calls. |

## Browser test coverage

Playwright runs an isolated project-owned Next dev server on `127.0.0.1:3107` with `reuseExistingServer: false`. It does not touch other local services.

Covered in `e2e/learning-flow.spec.ts` across desktop Chromium and Pixel 7 mobile:

- Guest dashboard content and Axe high-impact scan (light + dark theme).
- Movement library search by everyday synonym and Axe scan; ⌘/Ctrl+K shortcut opens library; mobile menu navigation.
- All 8 movement detail routes render their own conceptual motion label, draft disclosure, and viewer disclaimer (`lower leg straightening` etc.).
- Viewer region/controls: play (timeline advances), side view toggle (`aria-pressed`), disclaimer visible; no "No movement-specific 3D demo yet" heading.
- Guest redirects for `/study`, `/flashcards`, `/tutor`, `/account` to `/login?next=…`.
- Login and register pages: expected fields, buttons, links, and Axe scans.
- Incomplete auth callback `/auth/callback` redirects to `/login?error=auth_callback_failed` with the error message (scoped to `.form-message-error` because Next's route announcer also has `role="alert"`).
- Unauthenticated `POST /api/ai/chat` and `POST /api/learning-events` return `401` with JSON error messages.
- Mobile-only navigation test is intentionally skipped on the desktop project (1 skipped).

## Integration verification detail

`scripts/verify-integrations.mjs` loads `.env.local` if present, never prints secret values, and performs no writes/migrations.

Default mode result (2026-12-18):

- Required variables present: 5/5 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`); optional present: none.
- Supabase Auth health: `HTTP 200`.
- `movements?select=id,slug&limit=1`: `HTTP 200`, 0 rows returned anonymously.
- `learning_events`, `study_plans`, `profiles` anonymous reads: `HTTP 401` each (expected denial; anon has no table grant).

Live mode additions (`--live`):

- **Gemini:** model `gemini-3.5-flash-lite`; `HTTP 200`; 2 SSE chunks; `totalTokenCount: 9`; reply `READY`.
- **Rival A2A:** `HTTP 200`; state `completed`; reply `READY`.

## Production smoke checks

Verified against <https://physiomotion-ai-nine.vercel.app> after the Vercel Production deployment (`dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL`, commit `c9a2fd4`):

| Request | Observed |
|---|---|
| `GET /` | 200, app HTML with title `PhysioMotion AI — Movement learning studio` |
| `GET /library` | 200 |
| `GET /login`, `/register`, `/forgot-password` | 200 |
| `GET /movements/knee-extension` | 200; contains `Lower leg straightening` and `not been source-checked` |
| `GET /study`, `/tutor`, `/flashcards`, `/account` | 307 to `/login?next=%2F...` |
| `GET /reset-password` (signed out) | 307 to `/forgot-password` |
| `GET /auth/callback` | 307 to `/login?error=auth_callback_failed` |
| `POST /api/ai/chat` (unauthenticated) | 401 `{"error":"Sign in to use the AI study partner."}` |
| `POST /api/learning-events` (unauthenticated) | 401 `{"error":"Sign in to record learning activity."}` |

Secret scan: 83 tracked files, `.next/static`, and 11 production JS/CSS assets checked for the actual values of all five configured environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`): 0 matches. `.env.local` untracked, ignored, mode `0600`.

## Hosted Supabase checks (read-only)

- `list_migrations`: 3 applied migrations (`20261217215333_foundation`, `20261217215619_harden_content_policies_and_fk_indexes`, `20261217220002_auth_profile_bootstrap`).
- SQL catalog check: 27 public tables, 27 with RLS enabled; row counts 0 for `auth.users`, `profiles`, `movements`, `study_plans`, `flashcards`, `learning_events`, `ai_messages`.
- `GET /auth/v1/settings`: email provider enabled, signup enabled, `mailer_autoconfirm: false`.
- Security advisors: 2 WARN findings for `public.rls_auto_enable()` (platform event-trigger helper, `SECURITY DEFINER`, executable by `anon` and `authenticated`). Recorded as an open remediation item; not changed because hosted MCP is read-only.

## Environment and coverage limits

- No confirmed hosted auth user/inbox was available. Therefore browser tests only cover guest states; signed-in server components/actions, persistence, and authenticated `/api/ai/chat` for Gemini and Rival are **not verified end-to-end**.
- Production confirmation/reset email links were not sent/received; Supabase Auth production redirect URL configuration still needs owner verification.
- PGlite uses a disposable PostgreSQL-compatible database with a minimal mocked `auth.uid()`/`auth.users`; it does not replace Supabase local stack, PostgREST, Auth, or pgTAP. Docker/psql are not installed.
- R3F emits an upstream `THREE.Clock` deprecation warning during `next dev`; viewer functionality and tests pass.
- No content or animation has source/license or qualified clinical review.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is designed for client use; RLS/grants restrict rows. The remaining provider credentials stay server-side and are not present in client bundles.
