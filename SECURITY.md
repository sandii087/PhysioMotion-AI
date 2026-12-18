# Security and privacy baseline

_Last updated: 2026-12-18_

## Current controls

### Secrets and configuration

- `.env.local` is git-ignored, untracked, and has mode `0600`; `.env.example` contains placeholder names only.
- Actual values of all five configured environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY`) were scanned against 83 tracked files, `.next/static`, and 11 production JS/CSS assets: **0 matches**. The exact Rival agent endpoint path is not committed.
- `GEMINI_API_KEY`, `RIVAL_API_KEY`, and `RIVAL_AGENT_URL` are server-only environment variables (no `NEXT_PUBLIC_` prefix) and set in Vercel for Development, Preview, and Production. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are designed for browser/SSR use; database access is constrained by grants/RLS.
- AI adapters, prompt builder, and Supabase server helpers use `server-only`.
- Rival endpoint is restricted to HTTPS host `cortexone-api.rival.io`; no arbitrary URL fetching from user input.

### Authentication and sessions

- Supabase Auth via `@supabase/ssr`; sessions stored in HTTP cookies and refreshed in `proxy.ts` using `auth.getUser()` (server-verified JWT, not `getSession()` trust).
- Protected routes (`/study`, `/flashcards`, `/account`, `/tutor`) redirect guests to `/login?next=<path>`; guest-only pages (`/login`, `/register`, `/forgot-password`) redirect signed-in users home; `/reset-password` remains reachable to allow recovery sessions and otherwise redirects to `/forgot-password`.
- `/auth/callback` accepts only `code` or `token_hash` with known email OTP types; failures redirect to `/login?error=auth_callback_failed`. `safeNextPath` restricts redirects to same-origin paths (rejects `//` and `/\`).
- Email/password validation: 8–72 character passwords, email length/pattern checks, max lengths for display name (80) and other fields; friendly error mapping does not reveal raw upstream errors.
- Server Actions derive the current user via `getSessionUser()` and never trust client-supplied user ids; updates/deletes are additionally scoped with `.eq("user_id", user.id)`.
- Sign-out is a server action that clears the Supabase session and revalidates layout.

### Database and RLS

- Hosted project has 3 applied migrations and 27 public tables, all with RLS enabled. All hosted app tables and `auth.users` are empty (0 rows).
- Least-privilege table grants: anonymous/publishable access only to intended public read tables; owner-scoped tables are inaccessible to `anon` (verified `HTTP 401` on `learning_events`, `study_plans`, `profiles`).
- Public catalog reads are restricted by policy to published content (no rows currently published).
- `user_roles` has no client write grant; new auth users get a `student` role only via the Auth trigger (`private.handle_new_auth_user`), and profile rows are bootstrapped by trigger.
- Quiz answer keys (`quiz_question_keys`) are separated and not exposed to students; score/correctness writes are service-role only.
- AI assistant/tool message persistence is not implemented in the app; no service-role key is configured. Chat transcripts are client-session-only and never stored.
- `npm run db:validate` (PGlite) verifies table RLS coverage and public/student/admin/cross-user/answer-key/assistant-message/Auth-trigger boundaries. This is not a full Supabase stack test.

### AI endpoint protections

- `POST /api/ai/chat`: auth required (`401`), per-user in-memory rate limit 12 requests/60s (`429` + rate-limit headers + `Retry-After`), 64 KiB body cap (`413`), JSON validation, provider allowlist (`gemini` | `rival`), 20-message and 4,000-char per-message limits, 30,000 total-char limit, latest message must be from user, movement slug must be one of the 8 curated terms.
- `POST /api/learning-events`: auth required (`401`), 60 events/min per-user in-memory limit, event-type allowlist, movement slug validation, 30-minute dedup window; `user_id` comes from the session.
- Gemini calls use server-only `x-goog-api-key`; output is plain text streamed to the browser; safety/blocked chunks replace with a safe notice. Rival replies are plain text and capped at 12,000 chars.
- System prompt forbids diagnosis/treatment, asking for/repeating health information, inventing citations/ranges/muscle actions, and claiming content is reviewed/validated; it labels the 8 terms as unreviewed drafts.
- Provider timeouts: 45s; aborted client requests cancel upstream via `AbortSignal`.

### Content and privacy

- All 8 terms remain `draft`; all 8 concept motions are `conceptual-only` and explicitly labeled as schematic geometry, not anatomical models or measured ranges.
- No patient data, medical records, imported external content, or third-party anatomy assets are included.
- UI warns against entering personal health information and states the app is educational, not diagnosis/treatment.

## Verification evidence

- `git check-ignore -v .env.local` → `.gitignore`; `git ls-files .env.local` empty; mode `-rw-------`.
- Secret scans (tracked files, local build, production assets): 0 leaks.
- Production smoke checks: protected routes 307 to login; unauthenticated AI/event APIs return 401 JSON; `/auth/callback` failure path redirects to login error; public pages return 200.
- `npm audit`: 0 vulnerabilities (with dependency upgrades ESLint 10.17.0, PostCSS 8.5.35, Vitest 5.1.2).
- Supabase security advisors: 2 WARN findings (see open items).

## Open risks and required follow-ups

1. **In-memory rate limiting:** per serverless instance, resets on cold start, not shared across regions/instances. This is a prototype-level guard, not durable abuse protection. Add a shared store (Redis/Upstash) or edge firewall before real traffic.
2. **Supabase security advisor WARN:** `public.rls_auto_enable()` (platform-managed `SECURITY DEFINER` event-trigger helper, owner `postgres`) is executable by `anon` and `authenticated` via RPC. Not created by app migrations; it only enables RLS during DDL event triggers. Remediation: in a future migration (with authorized hosted write access) run `revoke execute on function public.rls_auto_enable() from public, anon, authenticated;`. Hosted MCP remained read-only, so this is not applied.
3. **Signed-in flows unverified end-to-end:** no confirmed hosted test account; authorization/persistence paths are code-reviewed and unit/RLS-validated but not browser-verified with a real session.
4. **Auth email redirects:** production callback URL must be added/verified in Supabase Auth URL configuration for confirmation/reset emails.
5. **AI provider terms:** review Gemini free-tier and Rival account terms/quotas; responses are untrusted model output, not professional advice. No human review layer exists.
6. **Content/clinical:** no source/license verification or qualified clinical review has been completed; keep all content draft and do not use conceptually for diagnosis or treatment.
7. **Hosted migration history:** hosted versions differ from local filenames; reconcile before any `supabase db push`.
8. **No account deletion/email change:** not implemented in this prototype; state this clearly to testers.

## Required before real users

- Complete signed-in E2E verification and auth email flows.
- Shared rate limiting / WAF and monitoring/alerting.
- Apply the `rls_auto_enable` execute revocation after hosted write approval.
- Source/license and clinical review for all movement content and animations.
- Privacy notice and retention policy appropriate to the deployed educational use case.
