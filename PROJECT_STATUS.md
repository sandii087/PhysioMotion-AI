# PhysioMotion AI — Project Status

_Last updated: 2026-12-18_

## Current checkpoint

The application is **deployed as an educational prototype** on Vercel Production at <https://physiomotion-ai-nine.vercel.app>. The code commit deployed is `c9a2fd4` on private GitHub repository `sandii087/PhysioMotion-AI` (`main`). Hosted Supabase has the reviewed schema applied (3 migrations, 27 public tables all with RLS enabled), and live server-side Gemini and CortexOne Rival contracts were verified with minimal probes. The app has real Supabase Auth pages, practice tools, learning activity tracking, and an AI study partner route.

**Not yet verified end-to-end:** sign-up email confirmation, sign-in with a confirmed account, session-backed persistence flows, and authenticated `/api/ai/chat` requests, because no confirmed hosted test account/inbox exists. The prototype remains an educational draft product with 0 source-verified content records and 0 clinically reviewed animations.

## Verified environment and infrastructure

- Node.js `v26.15.0`, npm `11.21.3`.
- Git: branch `main`, private remote `sandii087/PhysioMotion-AI`; deployed app commit `c9a2fd4`.
- Vercel Hobby project `physiomotion-ai` (team `keeponn87-7349`), Node.js 26.x. Production deployment `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL` is Ready at <https://physiomotion-ai-nine.vercel.app>. Vercel env vars present for Development/Preview/Production: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY` (names only; values server-side/hidden).
- Vercel GitHub auto-deploy is not connected (`vercel git connect` requires the account owner's GitHub Login Connection).
- Supabase hosted project migrations applied: `20261217215333_foundation`, `20261217215619_harden_content_policies_and_fk_indexes`, `20261217220002_auth_profile_bootstrap`. Hosted schema has 27 public tables, all 27 with RLS enabled; all application tables and `auth.users` currently have 0 rows. Hosted migration versions differ from local migration filenames; reconcile before any `supabase db push`.
- Supabase Auth hosted settings: email sign-in enabled, sign-ups enabled, `mailer_autoconfirm: false` (email confirmation required). Production redirect URL configuration for confirmation/reset emails still needs to be verified/added in Supabase Auth.
- Local `.env.local` exists (mode `0600`), is git-ignored and untracked. `.env.example` lists placeholder variable names only.
- Supabase CLI `3.7.0` via `npx`; Docker and `psql` are absent, so no local Supabase stack/pgTAP run. PGlite validation runs locally (`npm run db:validate`).
- Supabase security advisors report 2 WARN findings for the platform-managed `public.rls_auto_enable()` event-trigger helper executable by `anon`/`authenticated`; not created by app migrations, and not yet remediated on hosted.

## Progress by phase

| Phase | Status | Notes |
|---|---|---|
| 1. Foundation | Complete for prototype | Next.js 16 App Router, TypeScript, responsive shell, light/dark theme, auth-aware navigation, dashboard, searchable library, movement detail pages. |
| 2. Database/auth | Integrated; hosted schema applied; signed-in flow unverified | 3 migrations applied hosted; 27/27 public tables RLS-enabled; 401 anonymous probes on owner-scoped tables; Auth pages, SSR cookie session refresh in `proxy.ts`, protected/guest-only routes, account settings. No confirmed hosted user tested. |
| 3. Knowledge base | Draft seed only | 8 local draft terms; 0 source-verified/published records; 0 imports; no DB movement seed rows. |
| 4. 3D engine | Conceptual prototype | 8 movement-specific procedural schematic motions; orbit/zoom, front/side view, play/pause, scrub, speed, reset, fullscreen. 0 reviewed/clinically validated animations; 0 third-party assets. |
| 5. AI agent | Live providers verified; authenticated route unverified | Server-only Gemini SSE streaming (default `gemini-3.5-flash-lite`) and Rival A2A v0.3 `message/send` adapters. Live probes returned READY for both. `/api/ai/chat` requires auth + 12/min in-memory per-user limit. Chat transcripts are session-only (no persistence). |
| 6. Student tools | Implemented; persistence unverified with a real session | Study planner, flashcards/reviews, learning-events tracking, dashboard stats/recent activity, account summary/settings. All gated by `requireUser` and scoped by user id/RLS. |
| 7. Administration/security | Baseline hardened | Least-privilege grants, RLS, owner-scoped policies, quiz keys separated, server-only AI modules, input/rate limits, safe redirects, secret hygiene verified. No admin UI; hosted advisor warnings remain. |
| 8. Testing/optimization | Passing for implemented scope | See `TEST_REPORT.md`: 20 unit tests, 29 e2e passed (1 skipped), lint/typecheck/build/audit/db-validate/integration probes pass; production smoke checks pass. |
| 9. Deployment | Production deployed | Vercel Production deployment live and publicly reachable. Auth email redirect allowlist, signed-in verification, and GitHub auto-deploy automation remain. |

## Factual baseline

- Local starter vocabulary: **8 draft terms**.
- Source-verified/published movement records: **0**.
- Movement-specific conceptual schematic motions: **8** (`conceptual-only`).
- Reviewed/clinically validated animations: **0**.
- Third-party anatomy/motion assets: **0**.
- AI providers live-verified with minimal probes: **2** (Gemini, CortexOne Rival).
- Authenticated AI chat route verified with a signed-in session: **0**.
- Hosted database migrations applied: **3**; hosted public tables with RLS: **27 of 27**.
- Hosted rows of application/auth data: **0**.
- Vercel production deployments: **1** (live).

## Remaining integration requirements

- **Signed-in E2E verification:** confirm an account through email, then test sign-in, profile bootstrap, planner, flashcards, learning events, dashboard/account stats, and `/api/ai/chat` for Gemini and Rival.
- **Supabase Auth URLs:** add/verify `https://physiomotion-ai-nine.vercel.app/auth/callback` in Auth Redirect URLs so production confirmation/reset links return to the production site.
- **Hosted advisor remediation:** revoke `EXECUTE` on `public.rls_auto_enable()` from `public`, `anon`, and `authenticated` via a future migration with authorized hosted write access.
- **Shared rate limiter / abuse controls:** current limiter is in-memory per instance and resets on cold start; use a shared store or edge firewall before real traffic.
- **AI persistence (optional for next phase):** requires a server-only service-role credential; not configured. Do not expose service-role keys to the client.
- **Content/clinical review:** verify sources/licenses and obtain qualified anatomical review before publishing content or animations.
- **Vercel GitHub auto-deploy:** account owner must add a GitHub Login Connection, then `vercel git connect`.
- **Local Supabase stack/pgTAP:** run when Docker is available; keep migration history reconciled before any hosted CLI push.

## Next steps

1. Confirm a hosted test account and run the signed-in end-to-end verification checklist; record results in `TEST_REPORT.md`.
2. Configure Supabase Auth production redirect URLs.
3. Add a reviewed migration for the `rls_auto_enable` advisor warning when hosted write access is authorized.
4. Replace the in-memory limiter with a shared store before opening to broader users.
5. Continue source/license and clinical review for the 8 draft terms and their conceptual previews; keep all content labeled draft until reviewed.
