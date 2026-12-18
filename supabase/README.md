# Supabase development notes

## Boundary and current status

- `config.jsonc` is for the local Supabase stack only: it points local auth redirects at `127.0.0.1:3107` and disables automatic Data API table exposure.
- **Hosted project:** 3 migrations have been applied and recorded in hosted migration history:
  - `20261217215333` — `foundation`
  - `20261217215619` — `harden_content_policies_and_fk_indexes`
  - `20261217220002` — `auth_profile_bootstrap`
- Read-only checks confirmed 27 public tables, all 27 with RLS enabled, and 0 rows of application/auth data (`auth.users` included). Hosted migration versions differ from the local `.sql` filenames; reconcile history before running any `supabase db push`.
- Hosted MCP access is read-only per project instructions. Do not use a remote target with `db push`, `migration up`, or other write commands without explicit authorization.
- Supabase CLI `3.7.0` is available via `npx`, but Docker and `psql` are absent, so `supabase start`, `supabase db reset`, and `supabase test db` are not currently available.

## Local validation performed

`npm run db:validate` runs the three migration files against a disposable in-memory PostgreSQL 17-compatible PGlite database. It creates minimal test roles and a mock `auth.users`/`auth.uid()` interface, checks that every public table has RLS, verifies the Auth trigger bootstraps profiles/student roles, and exercises public-read, owner-isolation, quiz answer-key, assistant-message, score-setting, and content-admin boundaries. It does not emulate Supabase Auth, PostgREST, Storage, or all managed extensions.

## Hosted probes (read-only)

`npm run verify:integrations` checks:

- Environment variable presence (names only).
- `GET /auth/v1/health` with the publishable key.
- Anonymous REST reads: `movements?select=id,slug&limit=1` returns `HTTP 200` with 0 rows; owner-scoped `learning_events`, `study_plans`, and `profiles` return `HTTP 401` (anonymous denied).

`GET /auth/v1/settings` showed email provider enabled, sign-ups enabled, and `mailer_autoconfirm: false`. Production redirect URLs for confirmation/reset emails still need to be added/verified in the hosted Auth settings.

## Security advisor finding

Supabase security advisors report 2 WARN items: `public.rls_auto_enable()` is a `SECURITY DEFINER` function owned by `postgres` (platform `ensure_rls` event-trigger helper) executable by `anon` and `authenticated`. It is not created by these migration files. Recommended remediation in a future authorized hosted migration:

```sql
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
```

This was not applied because hosted access remained read-only and no hosted write authorization was available in this session.

## Local stack workflow (when Docker is available)

```bash
npx supabase start
npx supabase db reset
npx supabase test db
```

First create pgTAP coverage for each user-owned table and verify anon/student/admin allow/deny cases. Resolve all local failures and reconcile migration history before requesting any hosted write access.

## Migration review points

- Every `public` table has RLS enabled.
- Client privileges are explicitly revoked and only narrowly granted back.
- Public content policies expose only published records; user-specific records are owner-scoped.
- The `user_roles` table has no client write grant. Role assignments require trusted provisioning; the Auth trigger grants only `student`.
- New auth users get a `profiles` row and `student` role automatically via the `private.handle_new_auth_user()` trigger function (not executable by `anon`/`authenticated`).
- Correct quiz answer keys are separate from public quiz question records.
- Assistant/tool AI messages cannot be written by clients; score/correctness and assistant-message writes are service-role only.
- No sample movement data is seeded in the database; content and ROM remain empty until sourced and reviewed.
