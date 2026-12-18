# Morning report — PhysioMotion AI

_Date: 2026-12-18 (IST)_

## Snapshot

| Item | Status |
|---|---|
| Live production URL | <https://physiomotion-ai-nine.vercel.app> |
| GitHub repository | <https://github.com/sandii087/PhysioMotion-AI> (private, `main`) |
| Current deployed code commit | `6840de8` — `docs: record Vercel CLI Hobby attribution requirement` (contains upgrade code from `a8d38ae`) |
| Vercel deployment | Production, `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` (`physiomotion-5z502s7jn-keeponn87-7349.vercel.app`), Ready 2026-12-18 12:31 IST, aliased to production URL |
| Upgrade status | Live in Production; live smoke checks passed (see `DEPLOYMENT.md` / `TEST_REPORT.md`). Earlier attempt `dpl_3efao8S6dhTXeS18uGi6SwG2vaLF` for `a8d38ae` was blocked by Hobby commit-author attribution, then resolved with owner-email attribution on `6840de8`. |
| Product status | Clearly labeled educational prototype. Licensed anatomy asset and redesigned app are live; all movement content/motions remain unreviewed draft. Signed-in flow and authenticated AI route still **not verified end-to-end**. |

## Completed features (upgrade)

- **Full-app premium liquid-glass redesign:** complete light palette
  (`#F5FAFB`, `#DDF3F5`, `#087E8B`, `#102A43`, `#BCE8DE`, `#FFFFFF`) and
  coordinated navy/midnight dark theme in `app/globals.css`; frosted glass
  panels, flowing gradients, editorial typography scale, generous spacing,
  cursor-responsive 3D tilt cards for pointer-fine devices only (disabled for
  touch and reduced-motion), CSS page transitions, loading/error/not-found
  boundaries, and consistent styling across dashboard, library, movement
  detail, anatomy lab, tutor, flashcards, planner, progress, account, auth
  pages and the quiz/viva placeholder.
- **Floating navigation dock:** collapsible desktop glass dock with active
  indicators, cookie/localStorage persistence (SSR-safe initial state), mobile
  drawer, theme toggle persisted, Cmd/Ctrl+K shortcut to the library, lock
  indicators for guest-protected routes, and a "Soon" non-navigable item for
  quizzes & viva practice. Destinations: Overview, Movement library, 3D anatomy
  lab, AI study partner, Flashcards, Quizzes & viva practice (Soon), Study
  planner, Learning progress, Account settings.
- **Redesigned dashboard (`/`):** spacious greeting, real licensed anatomy
  hero viewer, explore-movement primary CTA, AI study partner entry,
  movement-of-the-day, continue-learning, and study progress summaries.
- **Licensed anatomy asset:** curated real human anatomy model from
  Z-Anatomy `Startup.blend` (derived from BodyParts3D), exported to
  `public/models/anatomy.glb` with manifest. **151 structures** (40 bones, 82
  muscles, 14 ligaments, 2 tendons, 13 grouped body-surface segments), **239,804
  triangles**, 5.2 MB GLB. Source/license/attribution/modifications documented
  in `ASSET_LICENSES.md`, `public/licenses/anatomy-license.txt`,
  `scripts/anatomy/README.md`. Derivative distributed under **CC BY-SA 4.0**;
  required attribution to BodyParts3D and Z-Anatomy.
- **3D anatomy lab (`/anatomy`):** immersive workspace with large central
  licensed model, orbit/zoom, front/side/posterior/three-quarter views,
  structure browser and search (151 structures), modes (skeleton, muscles,
  body surface, bones + muscles, X-ray layers, isolate one, joint focus),
  draft motion playback/comparison, planes/axes, hide/show, labels, advanced
  settings, fullscreen, mobile-safe framing, source/license panel and honest
  limitations. Unsupported anatomical layers are explicitly listed.
- **Movement-specific anatomical viewer:** replaced the old procedural
  primitive schematic viewer (`components/movement-scene.tsx` and
  `lib/movement-motion.ts` removed) with 8 movement-specific draft
  rigid-segment illustrations on the licensed rig (`lib/anatomy-rig.ts`,
  `lib/anatomy-motions.ts`, `components/anatomy-scene.tsx`,
  `components/anatomy-viewer.tsx`, `lib/anatomy-viewer-state.ts`). Includes
  play/pause, scrub, speed, compare/opposing motions, mode/camera switching,
  muscle highlighting, draft range/limitation notes. All 8 records are
  `contentStatus: "draft"`, `animationStatus: "anatomical-draft"` and carry
  source attribution + draft notices.
- **AI study partner upgrades (`/tutor`):** redesigned readable workspace,
  provider configuration indicators (Gemini / CortexOne Rival server-key
  presence, not live health checks), suggested questions, movement context,
  quick viewer controls, loading/error/retry states, and a validated viewer
  tool protocol: assistant replies can emit `[[viewer:{...}]]` commands that
  are stripped from visible text and allowlist-validated client-side
  (`lib/anatomy-tools.ts`) before updating viewer state (mode, view, motion,
  muscle highlights, structure selection, joint focus, comparison, planes,
  labels, visibility, playback). No upstream tool execution or DB access is
  granted; chat remains session-only (not persisted).
- **New pages:** `/anatomy` (public 3D anatomy lab), `/progress` (signed-in
  learning progress), `/quiz-viva` (public honest "not implemented yet"
  placeholder; linked as Soon), plus `app/loading.tsx`, `app/error.tsx`,
  `app/not-found.tsx`.
- **Supabase Auth & practice tools (from prior phase, retained and
  restyled):** sign in/register/forgot/reset/callback, SSR cookie session
  refresh in `proxy.ts` (now protecting `/progress` too), protected routes,
  guest-only pages, sign out, account settings, study planner, flashcards and
  spaced review, learning-activity tracking (`view`, `animation_play`,
  `comparison`) with dedup, and dashboard/progress stats.
- **Existing providers retained:** server-only `/api/ai/chat` with auth,
  validation, 12/min in-memory limiter; Gemini SSE streaming (default
  `gemini-3.5-flash-lite`) and CortexOne Rival A2A v0.3 `message/send`
  (blocking). Prompt now grounded in the 8 draft terms, 151 structure IDs,
  draft motion notes/limitations and viewer tool protocol.

## Supabase results

Verified with earlier read-only Supabase MCP calls and `npm run
verify:integrations` (unchanged by the UI/anatomy upgrade):

- **Applied hosted migrations (3):**
  - `20261217215333` — `foundation`
  - `20261217215619` — `harden_content_policies_and_fk_indexes`
  - `20261217220002` — `auth_profile_bootstrap`
- **Hosted schema:** 27 public tables, **27 with RLS enabled**; all hosted
  public tables currently contain 0 rows; `auth.users` has 0 rows.
- **Auth settings (`GET /auth/v1/settings`):** email provider enabled,
  sign-ups enabled, `mailer_autoconfirm: false` (email confirmation required).
- **Anonymous REST probes (latest run):** `movements` returns `HTTP 200` with
  0 rows; owner-scoped `learning_events`, `study_plans`, and `profiles` return
  `HTTP 401` (anonymous access denied). 6/6 probes pass.
- **Local validation (`npm run db:validate`):** 3 local migrations applied in
  disposable PGlite; 27 RLS-protected tables and
  public/student/admin/owner/answer-key/assistant-message boundaries pass.
- **Security advisor:** 2 WARN findings for the platform-managed
  `public.rls_auto_enable()` `SECURITY DEFINER` event-trigger helper executable
  by `anon`/`authenticated`. Not created by app migrations; remediation
  requires revoking execute in a future hosted migration (not applied because
  hosted MCP is read-only).
- **Blockers / unverified:** no confirmed user account/inbox, so sign-up
  confirmation, sign-in, password reset, protected pages, persistence actions
  and signed-in visual inspection remain unverified end-to-end. Production
  auth email links need Supabase Auth URL configuration. No service-role key is
  configured (chat persistence intentionally unavailable). Hosted migration
  versions differ from local filenames.

## Rival results

- **Implemented:** server-only `lib/ai/rival.ts` adapter using legacy A2A
  contract: JSON-RPC 2.0 `message/send` with `A2A-Version: 0.3` and
  `Authorization: Bearer <RIVAL_API_KEY>`, endpoint allowlisted to HTTPS host
  `cortexone-api.rival.io`, 45s timeout, reply extraction from
  `result.artifacts[].parts[].text` with history fallback, error mapping, and
  12,000-character reply cap. Blocking (`text/plain`), not streamed.
- **Live verification (earlier 2026-12-18):** `npm run verify:integrations --
  --live` returned `HTTP 200`, task state `completed`, reply `"READY"`.
- **Not verified end-to-end through app route:** `/api/ai/chat` with
  `provider: "rival"` and viewer tool protocol adherence were not called with
  a signed-in session. No Rival streaming, upstream tool execution, database
  access or transcript persistence implemented.
- **Terms/limits:** Rival plan quota, rate limits, data-retention terms and
  billing remain to be confirmed in the owner's Rival account.

## Gemini results

- **Implemented:** server-only `lib/ai/gemini.ts` streaming adapter calling
  `models/<model>:streamGenerateContent?alt=sse` with `x-goog-api-key`; default
  `gemini-3.5-flash-lite` (overridable with `GEMINI_MODEL`),
  `maxOutputTokens: 900`, 45s timeout, SSE parsing, safety-block handling,
  error mapping.
- **Live verification (earlier 2026-12-18):** `npm run verify:integrations --
  --live` returned `HTTP 200`, 2 SSE chunks, `totalTokenCount: 9`, reply
  `"READY"` (minimal prompt with `maxOutputTokens: 24`).
- **Not verified end-to-end through app route:** `/api/ai/chat` with
  `provider: "gemini"` and viewer tool protocol adherence were not called with
  a signed-in session.
- **Limits:** free-tier key only; no paid tier or billing enabled.

## Anatomy and motion counts

| Category | Count |
|---|---|
| Local starter vocabulary terms | 8 (all `contentStatus: "draft"`) |
| Source-verified / published movement records | 0 |
| Imported external movement records | 0 |
| Movement-specific draft anatomical illustrations | 8 (`animationStatus: "anatomical-draft"`) |
| Reviewed / clinically validated animations | 0 |
| Licensed anatomy asset | 1 GLB + manifest (CC BY-SA 4.0 derivative) |
| Curated anatomy structures | 151 (40 bone, 82 muscle, 14 ligament, 2 tendon, 13 skin segments) |
| Curated geometry triangles | 239,804 (5.2 MB GLB) |

No anatomy/motion content is presented as clinically reviewed or validated.
Geometry is licensed Z-Anatomy / BodyParts3D anatomy (CC BY-SA 4.0); motion arcs
are draft rigid-segment illustrations, not measured ranges of motion. Not
included: nerves, vessels, organs, small hand/foot and many deeper muscles.

## Actual test results

All commands below were run in this project on 2026-12-18 after the upgrade:

| Command / check | Result |
|---|---|
| `npm run lint` | **Pass** (ESLint 10.17.0, 0 errors) |
| `npm run typecheck` | **Pass** |
| `npm test` | **Pass** — 8 files, 40 tests (anatomy catalog/motions/tools/state reducer, movements, flashcards, rate limit, AI request validation) |
| `npm run test:e2e` | **Pass** — 35 passed, 1 skipped (36 cases across desktop Chromium + Pixel 7 mobile; ~51s). Covers Axe (dashboard light/dark, library, anatomy lab, login, register), anatomy viewer controls, all 8 motion routes, anatomy lab interactions, quiz-viva honesty, guest redirects incl. `/progress`, failed callback, API 401s, mobile drawer nav, Cmd/Ctrl+K, library synonym search. |
| `npm run db:validate` | **Pass** — 3 migrations, 27 RLS-protected tables, access boundaries verified in disposable PGlite |
| `npm run build` | **Pass** — Next.js 16.5.3 production build; 18 app routes compiled plus proxy |
| `npm audit` | **Pass** — 0 vulnerabilities |
| `npm run verify:integrations` | **Pass** — 6/6 config + Auth health + RLS read probes |
| `npm run verify:integrations -- --live` | **Pass (earlier)** — 8/8 incl. minimal live Gemini and Rival calls |
| Local visual inspection | **Pass for captured public views** — home (desktop light/dark, mobile, tablet), library (desktop, mobile, drawer), movement detail (desktop/tablet/mobile/compare), anatomy lab (desktop/mobile/compare), login, register, forgot-password, quiz-viva, 404 |
| Production smoke checks | **Pass** — live public routes 200, guest redirects (incl. `/progress` → 307), 401 API gates, GLB 5,401,212 bytes with matching SHA-256, manifest 151 structures/0 missing, license attribution served, 0 secret matches in 17 live static assets. `/reset-password` guest returns 200 with streamed meta-refresh to `/forgot-password`. Details in `TEST_REPORT.md` / `DEPLOYMENT.md`. |

Coverage gaps: no browser test of a signed-in session or visual inspection of
signed-in-only pages; no end-to-end AI chat request through `/api/ai/chat`
(including viewer tool commands); no production email confirmation/reset test;
no local Docker/pgTAP Supabase stack test; no clinical/anatomy review. R3F
emits an upstream `THREE.Clock` deprecation warning during dev; viewer
functionality and tests pass.

## Security verification

- `.env.local` exists with mode `0600`, is git-ignored, and not tracked.
  `.env.example` contains placeholders only.
- Secret scan (without printing values): actual values of all five configured
  environment variables searched across 107 project files (source/public
  assets) and 27 built `.next/static` client files: **0 matches**. The exact
  Rival endpoint path is not committed.
- Server-only modules (`server-only`) guard AI adapters, prompt builder,
  availability helper and Supabase server helpers. Provider credentials are
  non-`NEXT_PUBLIC_` Vercel variables set for Development, Preview and
  Production.
- `/api/ai/chat` and `/api/learning-events` verify the session via
  `auth.getUser()` and return `401` unauthenticated; both enforce per-user
  in-memory rate limits (12/min chat, 60/min events) and input validation.
- AI viewer tool commands are untrusted input: streamed/complete
  `[[viewer:{...}]]` blocks are hidden from visible text; only allowlisted
  actions, enum values, existing structure/muscle IDs, joint presets and motion
  slugs pass (`lib/anatomy-tools.ts`); they cannot execute code, access the DB
  or invoke upstream provider tools.
- Server Actions derive user identity from the session and scope writes by
  `user_id`; RLS/least-privilege grants remain the database boundary.
  `safeNextPath` rejects unsafe redirect targets; auth callback accepts only
  known OTP types.
- Licensed anatomy asset is attribution-compliant (CC BY-SA 4.0 derivative);
  no non-compatible source components (e.g. CC BY-NC) included.
- No secrets or `.env.local` contents were written to documentation, commits,
  logs or responses.

## Remaining requirements and blockers

1. **Signed-in end-to-end verification:** confirm a hosted test account (email
   inbox needed) and verify sign-in, profile bootstrap, planner, flashcards,
   learning events/progress, dashboard/account stats and `/api/ai/chat` for
   Gemini and Rival including viewer tool commands; visually inspect
   signed-in pages.
2. **Supabase Auth redirect configuration:** add
   `https://physiomotion-ai-nine.vercel.app/auth/callback` and reset-password
   flow URLs to hosted Auth settings.
3. **Hosted security advisor remediation:** apply a future migration revoking
   execute on `public.rls_auto_enable()` from `public`/`anon`/`authenticated`
   with authorized hosted write access.
4. **Shared rate limiting:** replace/front the in-memory limiter with a shared
   store or edge firewall before real traffic.
5. **AI message persistence (optional):** requires a server-only service-role
   path (not configured); chat is session-only by design.
6. **Content and clinical review:** anatomy asset license/attribution is
   documented, but structure notes, muscle-role mappings, joint presets, rig
   motion arcs and all 8 movement drafts remain unreviewed. 0 source-verified
   records and 0 clinically reviewed animations.
7. **Quizzes & viva practice:** not implemented; placeholder page clearly says
   so. Requires reviewed question content before building.
8. **Vercel GitHub auto-deploy:** not connected; deployments are manual via
   Vercel CLI until the owner adds a GitHub Login Connection.
9. **Local Supabase stack/pgTAP:** unavailable here (no Docker/psql); PGlite
   validation is not a substitute for full Supabase integration tests.
10. **Migration history reconciliation:** hosted migration versions differ from
    local filenames; reconcile before any future `supabase db push`.

## Costs and limits

- **Vercel:** Hobby (free) plan; project on Node.js 26.x. Prior production
  build reported ~2 minutes billable build duration (4 CPU-minutes at 2 vCPU);
  upgrade deployment `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` built in 27.3s
  (upload 2.3s, queued 1.9s, aliasing <0.1s); see `DEPLOYMENT.md`. No paid
  add-ons or plan changes enabled. Hobby quotas/terms should be reviewed
  before real traffic.
- **Supabase:** existing free-tier hosted configuration; no paid add-ons,
  billing or plan changes. 27 tables with RLS, 0 rows of application/auth data.
- **Gemini:** free-tier API key only; minimal live verification used 9 tokens.
  No billing enabled. App rate limit 12/min and 900 output tokens cap.
- **CortexOne Rival:** live A2A call succeeded with the configured credential;
  account plan, quotas and terms not verified in dashboard. No paid service
  purchased.
- **Anatomy asset:** downloaded/built locally with free open-source Blender
  5.3.1 and CC BY-SA 4.0 source data; source files kept outside the repo.
  5.2 MB GLB is served from the app's own `public/models` directory (no
  external asset CDN).
- **Inference/usage guardrails:** auth required for both AI providers, per-user
  in-memory rate limit (12/min), 20-message session cap, 4,000 chars/message,
  30,000 total chars, 900 Gemini output tokens, 45s provider timeouts, 64 KiB
  request body cap. No background jobs or scheduled tasks.
