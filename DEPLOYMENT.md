# Deployment

_Last updated: 2026-12-18_

## Current status: Production deployed

- **Live URL:** <https://physiomotion-ai-nine.vercel.app> (publicly reachable; educational prototype).
- **Vercel project:** `physiomotion-ai`, team `keeponn87-7349`, Hobby plan, Node.js 26.x, Next.js preset.
- **Deployment:** Production deployment `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL`, URL `https://physiomotion-b92e896be-keeponn87-7349.vercel.app`, aliased to the live URL above. Created 2026-12-18, status Ready; build stage ~43s (reported billable duration ~2 min / 4 CPU-minutes on 2 vCPU).
- **Source:** private GitHub repository `sandii087/PhysioMotion-AI`, branch `main`, deployed code commit `c9a2fd4` (`feat: add Supabase auth, AI study partner, practice tools and conceptual previews`). Docs updates follow in a documentation-only commit.
- **Environment variables (names only):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`, all set for Development, Preview, and Production. `NEXT_PUBLIC_SITE_URL` and `GEMINI_MODEL` are optional and unset (auth URL derives from request host; Gemini defaults to `gemini-3.5-flash-lite`).
- **Supabase hosted:** 3 migrations applied (`20261217215333_foundation`, `20261217215619_harden_content_policies_and_fk_indexes`, `20261217220002_auth_profile_bootstrap`); 27 public tables, all RLS-enabled; 0 rows of application/auth data. Local migration filenames differ from hosted versions; do not run `supabase db push` without reconciling history.
- **Git auto-deploy:** not connected. `vercel git connect` requires the Vercel account owner to add a GitHub Login Connection under Vercel account authentication settings. Until then, deploy manually with `vercel --prod --yes` after checks pass.

## Production verification (2026-12-18)

| Check | Result |
|---|---|
| `GET /`, `/library`, `/login`, `/register`, `/forgot-password` | 200 |
| `GET /movements/knee-extension` | 200, contains `Lower leg straightening` + draft disclosure |
| `GET /study`, `/tutor`, `/flashcards`, `/account` | 307 to `/login?next=%2F...` |
| `GET /reset-password` signed out | 307 to `/forgot-password` |
| `GET /auth/callback` without valid params | 307 to `/login?error=auth_callback_failed` |
| `POST /api/ai/chat` unauthenticated | 401 JSON error |
| `POST /api/learning-events` unauthenticated | 401 JSON error |
| Secret scan of tracked files + local build + 11 production static assets | 0 leaks |

## Remaining deployment requirements

1. **Supabase Auth URL configuration:** add `https://physiomotion-ai-nine.vercel.app/auth/callback` to the hosted project's Auth Redirect URLs / Site URL so confirmation and password-reset emails return to production. Auth settings show email sign-up enabled with `mailer_autoconfirm: false`.
2. **Signed-in verification:** confirm a test account via email and verify protected pages, server actions, persistence, and authenticated `/api/ai/chat` for Gemini and Rival against production.
3. **Hosted security advisor:** apply a future migration revoking `EXECUTE` on platform helper `public.rls_auto_enable()` from `public`/`anon`/`authenticated` when hosted write access is authorized.
4. **Shared rate limiter:** current in-memory limiter is per-instance; add shared store/WAF before real-user traffic.
5. **GitHub auto-deploy:** connect Vercel GitHub Login Connection if push-to-deploy is wanted.
6. **Content/clinical review:** 0 verified records/animations remain; keep prototype clearly educational.

## Release history and boundaries

- Vercel refused a Preview first deployment because a project's first deployment must be Production; the user explicitly authorized deploying Production after tests passed. Production was deployed on 2026-12-18 after lint, typecheck, 20 unit tests, 29 passing/1 skipped e2e, PGlite migration validation, build, audit, and integration probes passed.
- Vercel's local project state (`.vercel`) and `.env.local` remain ignored and were not committed. A secret scan confirmed no credential values in tracked or built client assets.
- No paid Vercel add-ons, Supabase plan changes, Gemini billing, or Rival purchases were enabled. Hobby/free-tier limits apply; see `MORNING_REPORT.md` for costs and limits.
- No deployment rollback or destructive operation was performed.
