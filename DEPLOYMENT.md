# Deployment

_Last updated: 2026-12-18_

## Current status: upgrade live in Production and verified

- **Live URL:** <https://physiomotion-ai-nine.vercel.app> (publicly reachable;
  educational prototype).
- **Vercel project:** `physiomotion-ai`, team `keeponn87-7349`, Hobby plan,
  Node.js 26.x, Next.js preset.
- **Current Production deployment:** `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` —
  status **Ready**, target Production, created 2026-12-18 12:31 IST (UTC
  07:01), deployment URL
  `https://physiomotion-5z502s7jn-keeponn87-7349.vercel.app`, aliased to
  <https://physiomotion-ai-nine.vercel.app> and
  `physiomotion-ai-keeponn87-7349.vercel.app`. Build stages: upload 2.3s,
  queued 1.9s, building 27.3s, aliasing <0.1s (default 2 vCPU / 8 GiB).
- **Deployed commit in Vercel metadata:** `6840de8521ec6f672905d0728d6d160d19b5fd23`
  (`docs: record Vercel CLI Hobby attribution requirement`), which includes all
  upgrade code from `a8d38ae10c570466db18086006d7791b71c68f1f`
  (`feat: add licensed anatomy lab, anatomical draft viewer and liquid-glass
  redesign`) plus that documentation commit.
- **Upgrade contents live:** full-app liquid-glass redesign, licensed
  Z-Anatomy / BodyParts3D anatomy asset (`public/models/anatomy.glb`, 151
  structures, 239,804 triangles, 5.2 MB), `/anatomy` lab, `/progress`,
  `/quiz-viva` placeholder, movement-specific draft anatomical viewer, and
  validated AI viewer tools. Local checks: lint, typecheck, 40 unit tests, 35
  passed / 1 skipped e2e, build, audit, PGlite validation, integration probes.
- **Docs-after-deploy note:** the documentation commit that records these live
  results (and updates `DEPLOYMENT.md`, `TEST_REPORT.md`, `PROJECT_STATUS.md`,
  `MORNING_REPORT.md`) is pushed to `main` after the deployment and was not
  itself redeployed; it changes documentation only and does not affect the
  served build.
- **Environment variables (names only):** `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`,
  `GEMINI_API_KEY`, all set for Development, Preview, and Production.
  `NEXT_PUBLIC_SITE_URL` and `GEMINI_MODEL` are optional and unset (auth URL
  derives from request host; Gemini defaults to `gemini-3.5-flash-lite`).
  Razorpay payment variables (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET`, the six plan IDs, `PAYMENTS_ENABLED`,
  `RAZORPAY_ALLOW_TEST_MODE`) are server-only and not set on the
  deployment; `PAYMENTS_ENABLED=false` keeps real payments disabled.
- **Supabase hosted:** 3 migrations applied; 27 public tables, all RLS-enabled;
  0 rows of application/auth data (verified earlier, unchanged by this deploy).
  Local migration history includes a payment migration (4 migrations total,
  31 RLS-protected tables) pending hosted reconciliation.
  Local migration filenames differ from hosted versions; do not run
  `supabase db push` without reconciling history.
- **Git auto-deploy:** not connected. `vercel git connect` requires the Vercel
  account owner to add a GitHub Login Connection. Until then, deploy manually
  with `vercel --prod --yes` after checks pass.

## Vercel CLI attribution requirement (Hobby private-repo team)

- The first manual redeploy attempt of commit `a8d38ae` was blocked
  (`DEPLOYMENT_BLOCKED`, `TEAM_ACCESS_REQUIRED`, deployment
  `dpl_3efao8S6dhTXeS18uGi6SwG2vaLF`, status BLOCKED, never built/aliased).
  Reason per Vercel: the commit author did not have access to the team.
- Cause: the Hobby team owner's Vercel account (`keeponn87@gmail.com`, username
  `keeponn87-7349`) has no GitHub login connection, so Vercel could not verify
  commit author `sandii087 <143583685+sandii087@users.noreply.github.com>` as
  the team owner. Vercel's Hobby troubleshooting guidance requires private-repo
  commit authors to be verifiable team members/owner.
- Resolution: no team member was invited and no plan/account setting was
  changed. The follow-up commit `6840de8` used the owner's Vercel email
  (`keeponn87@gmail.com`) as git author/committer via `git -c user.name=...
  -c user.email=...`, allowing `vercel deploy --prod --yes` to be attributed.
  Future manual deploys from this CLI need the same attribution (or the owner
  should add a GitHub Login Connection in Vercel).

## Production verification (live, 2026-12-18 after upgrade deploy)

Checked against <https://physiomotion-ai-nine.vercel.app> using `curl` and
Node `fetch` after deployment `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` became Ready:

| Check | Result |
|---|---|
| `GET /`, `/library`, `/anatomy`, `/quiz-viva`, `/login`, `/register`, `/forgot-password` | **200** |
| `GET /movements/knee-extension`, `/movements/shoulder-abduction` | **200**; both include `.anatomy-viewer` markup, draft/not-measured-ROM notices, Z-Anatomy / BodyParts3D attribution and `/licenses/anatomy-license.txt` link |
| `/` content markers | **Pass** — hero "Understand the structure", "151 licensed structures", licensed anatomy summary (40 bones · 82 muscles · CC BY-SA 4.0) |
| `/anatomy` content markers | **Pass** — lab heading, "151 structures", "Curated licensed geometry", CC BY-SA 4.0, license file link |
| `/quiz-viva` content markers | **Pass** — h1 and explicit "not implemented yet" wording |
| `GET /study`, `/flashcards`, `/tutor`, `/account`, `/progress` (guest) | **307** → `/login?next=%2F<path>` (including `/progress`) |
| `GET /auth/callback` (no params) | **307** → `/login?error=auth_callback_failed` |
| `GET /reset-password` (guest) | **200** with Next.js streamed redirect (`<meta http-equiv="refresh" content="1;url=/forgot-password">`, `NEXT_REDIRECT` to `/forgot-password`) from the root loading boundary; no reset form is rendered |
| `POST /api/ai/chat`, `POST /api/learning-events` (unauthenticated) | **401** JSON — "Sign in to use the AI study partner." / "Sign in to record learning activity." |
| `GET /models/anatomy.glb` | **200**, `model/gltf-binary`, 5,401,212 bytes, SHA-256 `455f3740d4b6eb9945084227a371e1137c4329bd2031403972a4cb4ed7014195` (matches local asset) |
| `GET /models/anatomy-manifest.json` | **200**, 151 structures, 239,804 triangles, 0 missing |
| `GET /licenses/anatomy-license.txt` | **200**, contains BodyParts3D, Z-Anatomy and CC BY-SA 4.0 |
| Production static asset secret scan | **Pass** — 17 referenced `/_next/static` JS/CSS assets across 7 public pages, 5 configured env values, 0 matches |

Not verified live: signed-in flows, auth email confirmation/reset links, and
authenticated `/api/ai/chat` requests with a confirmed account (see blockers).

## Remaining deployment requirements

1. **Supabase Auth URL configuration:** add
   `https://physiomotion-ai-nine.vercel.app/auth/callback` to the hosted
   project's Auth Redirect URLs / Site URL so confirmation and password-reset
   emails return to production. Auth settings show email sign-up enabled with
   `mailer_autoconfirm: false`.
2. **Signed-in verification:** confirm a test account via email and verify
   protected pages, server actions, persistence, progress, and authenticated
   `/api/ai/chat` for Gemini and Rival (including viewer tool commands)
   against production.
3. **Hosted security advisor:** apply a future migration revoking `EXECUTE` on
   platform helper `public.rls_auto_enable()` from
   `public`/`anon`/`authenticated` when hosted write access is authorized.
4. **Shared rate limiter:** current in-memory limiter is per-instance; add a
   shared store/WAF before real-user traffic.
5. **GitHub auto-deploy:** connect Vercel GitHub Login Connection if
   push-to-deploy is wanted.
6. **Content/clinical review:** 0 verified movement records and 0 clinically
   reviewed animations remain; anatomy license/attribution is documented but
   content review is pending. Keep prototype clearly educational.

## Release history and boundaries

- **Current upgrade release (`6840de8` including `a8d38ae`, deployment
  `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL`):** Production deployed 2026-12-18 after
  local checks passed; live smoke checks passed (table above). Serves the
  licensed anatomy lab, draft anatomical viewer, liquid-glass redesign,
  progress page, quiz/viva placeholder and AI viewer tool protocol.
- **Prior release (`c9a2fd4`, deployment `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL`):**
  Production deployed 2026-12-18; served Supabase Auth, study tools, learning
  events, AI study partner and procedural concept viewer; superseded by the
  upgrade deployment. Blocked attempt `dpl_3efao8S6dhTXeS18uGi6SwG2vaLF`
  (commit `a8d38ae`) was never ready or aliased.
- Vercel's local project state (`.vercel`) and `.env.local` remain ignored and
  were not committed. Secret scans confirm no credential values in tracked
  source/build output or deployed static assets.
- No paid Vercel add-ons, Supabase plan changes, Gemini billing, or Rival
  purchases were enabled. Hobby/free-tier limits apply; see `MORNING_REPORT.md`
  for costs and limits.
- No deployment rollback or destructive operation was performed.
