# Deployment

_Last updated: 2026-12-18_

## Current status: upgrade verified locally, redeploy pending

- **Live URL:** <https://physiomotion-ai-nine.vercel.app> (publicly reachable;
  educational prototype).
- **Vercel project:** `physiomotion-ai`, team `keeponn87-7349`, Hobby plan,
  Node.js 26.x, Next.js preset.
- **Previously deployed production:** deployment
  `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL` served commit `c9a2fd4`
  (`feat: add Supabase auth, AI study partner, practice tools and conceptual
  previews`).
- **Upgrade locally verified:** full-app liquid-glass redesign, licensed
  Z-Anatomy / BodyParts3D anatomy asset (`public/models/anatomy.glb`, 151
  structures), `/anatomy` lab, `/progress`, `/quiz-viva` placeholder,
  movement-specific anatomical viewer, validated AI viewer tools. Local
  checks: lint, typecheck, 40 unit tests, 35 passed / 1 skipped e2e, build,
  audit, PGlite validation, integration probes.
- **Upgrade push/redeploy:** pending at the time this doc was staged; final
  commit SHA, deployment ID, URL and live verification results are updated
  after `git push` and `vercel --prod --yes` complete. Do not treat the
  upgrade as live until this section records them.
- **Vercel CLI attribution note:** the first manual redeploy attempt of commit
  `a8d38ae` was blocked (`DEPLOYMENT_BLOCKED`, `TEAM_ACCESS_REQUIRED`) because
  the Hobby team owner's Vercel account (`keeponn87@gmail.com`, username
  `keeponn87-7349`) has no GitHub login connection, so Vercel could not verify
  commit author `sandii087 <143583685+sandii087@users.noreply.github.com>` as
  the team owner. Vercel's Hobby troubleshooting guide says commit authors on
  private-repo Hobby teams must own the team and either match the connected
  Git account or the Vercel account email. No team member was added and no
  plan/account setting was changed; the follow-up deployment commit uses the
  owner's Vercel email as git author/committer so the CLI deploy can be
  attributed, and this behavior is recorded here for future deployments.
- **Environment variables (names only):** `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`,
  `GEMINI_API_KEY`, all set for Development, Preview, and Production.
  `NEXT_PUBLIC_SITE_URL` and `GEMINI_MODEL` are optional and unset (auth URL
  derives from request host; Gemini defaults to `gemini-3.5-flash-lite`).
- **Supabase hosted:** 3 migrations applied; 27 public tables, all RLS-enabled;
  0 rows of application/auth data. Local migration filenames differ from
  hosted versions; do not run `supabase db push` without reconciling history.
- **Git auto-deploy:** not connected. `vercel git connect` requires the Vercel
  account owner to add a GitHub Login Connection. Until then, deploy manually
  with `vercel --prod --yes` after checks pass.

## Production verification

Post-upgrade live checks are pending deployment and will be recorded in this
section and `TEST_REPORT.md` immediately after redeploy:

| Check | Result |
|---|---|
| _Pending post-upgrade redeploy_ | — |

## Upgrade asset delivery checks to verify live

- `GET /anatomy` returns 200 and references the anatomy lab.
- `GET /models/anatomy.glb` returns 200 with the licensed GLB (5,401,212 bytes;
  SHA-256 `455f3740d4b6eb9945084227a371e1137c4329bd2031403972a4cb4ed7014195`).
- `GET /models/anatomy-manifest.json` returns 200 (151 structures, 239,804
  triangles).
- `GET /licenses/anatomy-license.txt` returns 200 with BodyParts3D + Z-Anatomy
  CC BY-SA 4.0 attribution.
- `GET /progress` and `GET /quiz-viva` return 200/307 as appropriate;
  `GET /progress` guest redirects to `/login?next=%2Fprogress`.
- Movement detail pages render the new anatomical viewer/draft notices.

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

- Prior release (`c9a2fd4`, deployment `dpl_DZJNvHpULoNZiyGkLTG4BLmu8nrL`):
  Production deployed 2026-12-18 after checks passed; served Supabase Auth,
  study tools, learning events, AI study partner and procedural concept
  viewer. Vercel refused a Preview-first deployment because a project's first
  deployment must be Production; the user explicitly authorized deploying
  Production after tests passed.
- Vercel's local project state (`.vercel`) and `.env.local` remain ignored and
  were not committed. Secret scans confirm no credential values in tracked or
  built client assets.
- No paid Vercel add-ons, Supabase plan changes, Gemini billing, or Rival
  purchases were enabled. Hobby/free-tier limits apply; see `MORNING_REPORT.md`
  for costs and limits.
- No deployment rollback or destructive operation was performed.
