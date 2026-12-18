# Security and privacy baseline

_Last updated: 2026-12-18_

## Current controls

### Secrets and configuration

- `.env.local` is git-ignored, untracked, and has mode `0600`; `.env.example`
  contains placeholder names only.
- Actual values of all five configured environment variables
  (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`) were scanned against
  107 project source/public files and 27 built `.next/static` client files:
  **0 matches**. The exact Rival agent endpoint path is not committed.
- `GEMINI_API_KEY`, `RIVAL_API_KEY`, and `RIVAL_AGENT_URL` are server-only
  environment variables (no `NEXT_PUBLIC_` prefix) and set in Vercel for
  Development, Preview, and Production. `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are designed for browser/SSR use;
  database access is constrained by grants/RLS.
- AI adapters, prompt builder, availability helper (`lib/ai/availability.ts`)
  and Supabase server helpers use `server-only`.
- Rival endpoint is restricted to HTTPS host `cortexone-api.rival.io`; no
  arbitrary URL fetching from user input.
- `/tutor` availability indicators expose only boolean configuration presence
  for Gemini/Rival (and disabled controls when absent); they do not expose
  credential values or endpoint paths.

### Authentication and sessions

- Supabase Auth via `@supabase/ssr`; sessions stored in HTTP cookies and
  refreshed in `proxy.ts` using `auth.getUser()` (server-verified JWT, not
  `getSession()` trust).
- Protected routes (`/study`, `/flashcards`, `/account`, `/tutor`, `/progress`)
  redirect guests to `/login?next=<path>`; guest-only pages (`/login`,
  `/register`, `/forgot-password`) redirect signed-in users home;
  `/reset-password` remains reachable to allow recovery sessions and otherwise
  redirects to `/forgot-password`.
- `/auth/callback` accepts only `code` or `token_hash` with known email OTP
  types; failures redirect to `/login?error=auth_callback_failed`.
  `safeNextPath` restricts redirects to same-origin paths (rejects `//` and
  `/\`).
- Email/password validation: 8–72 character passwords, email length/pattern
  checks, max lengths for display name (80) and other fields; friendly error
  mapping does not reveal raw upstream errors.
- Server Actions derive the current user via `getSessionUser()` and never
  trust client-supplied user ids; updates/deletes are additionally scoped with
  `.eq("user_id", user.id)`.
- Sign-out is a server action that clears the Supabase session and revalidates
  layout.
- Theme (`physiomotion-theme`) and collapsed-nav preference
  (`physiomotion-nav-collapsed`) cookies store only non-sensitive UI strings
  validated when read by the root layout.

### Database and RLS

- Hosted project has 3 applied migrations and 27 public tables, all with RLS
  enabled. All hosted app tables and `auth.users` are empty (0 rows).
- Least-privilege table grants: anonymous/publishable access only to intended
  public read tables; owner-scoped tables are inaccessible to `anon` (verified
  `HTTP 401` on `learning_events`, `study_plans`, `profiles`).
- Public catalog reads are restricted by policy to published content (no rows
  currently published).
- `user_roles` has no client write grant; new auth users get a `student` role
  only via the Auth trigger (`private.handle_new_auth_user`), and profile rows
  are bootstrapped by trigger.
- Quiz answer keys (`quiz_question_keys`) are separated and not exposed to
  students; score/correctness writes are service-role only.
- AI assistant/tool message persistence is not implemented in the app; no
  service-role key is configured. Chat transcripts are client-session-only and
  never stored.
- `npm run db:validate` (PGlite) verifies table RLS coverage and
  public/student/admin/cross-user/answer-key/assistant-message/Auth-trigger
  boundaries. This is not a full Supabase stack test.

### AI endpoint and viewer tool protections

- `POST /api/ai/chat`: auth required (`401`), per-user in-memory rate limit 12
  requests/60s (`429` + rate-limit headers + `Retry-After`), 64 KiB body cap
  (`413`), JSON validation, provider allowlist (`gemini` | `rival`), 20-message
  and 4,000-char per-message limits, 30,000 total-char limit, latest message
  must be from user, movement slug must be one of the 8 curated terms.
- `POST /api/learning-events`: auth required (`401`), 60 events/min per-user
  in-memory limit, event-type allowlist, movement slug validation, 30-minute
  dedup window; `user_id` comes from the session.
- Gemini calls use server-only `x-goog-api-key`; output is plain text streamed
  to the browser; safety/blocked chunks replace with a safe notice. Rival
  replies are plain text and capped at 12,000 chars.
- System prompt forbids diagnosis/treatment, asking for/repeating health
  information, inventing citations/ranges/muscle actions, and claiming content
  is reviewed/validated; it labels the 8 terms and all motion mappings as
  unreviewed drafts and discloses anatomy/motion limitations.
- **AI viewer tools (`[[viewer:{...}]]`):** model output is untrusted. The
  client hides complete and partially streamed markers from visible text and
  parses only JSON command blocks with an allowlisted action
  (`set_mode`, `select_structure`, `highlight_muscles`, `set_view`,
  `toggle_planes`, `toggle_labels`, `load_motion`, `play_motion`,
  `pause_motion`, `clear_motion`, `set_progress`, `set_playback_speed`,
  `focus_joint`, `set_compare`, `set_visibility`, `reset_view`, etc.), enum
  values, numeric bounds (playback speed 0.1–3), joint preset IDs, motion
  slugs and existing structure IDs. Highlights
  accept only curated muscle IDs (1–8); unknown actions/IDs and loose types are
  rejected (`lib/anatomy-tools.ts`). Commands only update client viewer state
  through the pure reducer; they cannot execute code, access storage, make
  network calls or invoke upstream Rival/Gemini tools. Model output is rendered
  as plain text (React escaping); no HTML injection.
- Provider timeouts: 45s; aborted client requests cancel upstream via
  `AbortSignal`.

### Content, assets and privacy

- All 8 movement terms remain `draft`; all 8 illustrations are
  `anatomical-draft`, explicitly labeled as draft rigid-segment illustrations
  on licensed geometry, not measured ranges of motion or clinically reviewed
  guidance.
- Licensed anatomy asset `public/models/anatomy.glb` +
  `public/models/anatomy-manifest.json` is a CC BY-SA 4.0 derivative of
  Z-Anatomy (derived from BodyParts3D); attribution and modification notice are
  published at `public/licenses/anatomy-license.txt`. Does not include
  non-compatible licensed source components. Content is not clinically
  reviewed.
- No patient data, medical records, or imported external movement content are
  included. Public 3D pages (`/`, `/library`, `/movements/*`, `/anatomy`) work
  for guests; `/tutor` and practice tools remain auth-gated.
- UI warns against entering personal health information and states the app is
  educational, not diagnosis/treatment.
- Quizzes & viva practice page is an honest placeholder; Cmd/Ctrl+K only routes
  to `/library`; future-feature nav item is non-navigable and marked Soon.
- WebGL/model loading is client-side dynamic; no third-party tracking scripts,
  analytics or external asset CDNs are loaded.

## Verification evidence

- `git check-ignore -v .env.local` → `.gitignore`; `git ls-files .env.local`
  empty; mode `-rw-------`.
- Secret scan (project files + `.next/static`): 0 leaks; post-deploy scan of
  17 referenced production `/_next/static` JS/CSS assets: 0 matches for all 5
  configured env values.
- Automated Axe checks (critical/serious) and auth/API tests pass in
  `npm run test:e2e`; full results in `TEST_REPORT.md`.
- Production smoke checks after the upgrade deployment are listed in
  `DEPLOYMENT.md` / `TEST_REPORT.md`.
- `npm audit`: 0 vulnerabilities.
- Supabase security advisors: 2 WARN findings (see open items).

## Open risks and required follow-ups

1. **In-memory rate limiting:** per serverless instance, resets on cold start,
   not shared across regions/instances. This is a prototype-level guard, not
   durable abuse protection. Add a shared store (Redis/Upstash) or edge
   firewall before real traffic.
2. **Supabase security advisor WARN:** `public.rls_auto_enable()`
   (platform-managed `SECURITY DEFINER` event-trigger helper, owner `postgres`)
   is executable by `anon` and `authenticated` via RPC. Not created by app
   migrations; it only enables RLS during DDL event triggers. Remediation: in a
   future migration (with authorized hosted write access) run
   `revoke execute on function public.rls_auto_enable() from public, anon, authenticated;`.
   Hosted MCP remained read-only, so this is not applied.
3. **Signed-in flows unverified end-to-end:** no confirmed hosted test account;
   authorization/persistence paths are code-reviewed and unit/RLS-validated but
   not browser-verified with a real session. Authenticated AI chat with Gemini,
   Rival and viewer tool commands is likewise unverified in-browser.
4. **Auth email redirects:** production callback URL must be added/verified in
   Supabase Auth URL configuration for confirmation/reset emails.
5. **AI provider terms:** review Gemini free-tier and Rival account
   terms/quotas; responses are untrusted model output, not professional advice.
   No human review layer exists. AI viewer commands are validated client-side
   but could still produce misleading educational sequences; draft UI notices
   and disclaimers remain required.
6. **Content/clinical:** anatomy asset license/attribution is documented, but
   no qualified anatomy/clinical review has been completed for structure notes,
   muscle-role mappings, joint presets, motion arcs or movement records; keep
   all content draft and do not use for diagnosis or treatment.
7. **Hosted migration history:** hosted versions differ from local filenames;
   reconcile before any `supabase db push`.
8. **No account deletion/email change:** not implemented in this prototype;
   state this clearly to testers.

## Required before real users

- Complete signed-in E2E verification and auth email flows.
- Shared rate limiting / WAF and monitoring/alerting.
- Apply the `rls_auto_enable` execute revocation after hosted write approval.
- Source/license and clinical review for all movement/anatomy content and
  motion illustrations.
- Privacy notice and retention policy appropriate to the deployed educational
  use case.
