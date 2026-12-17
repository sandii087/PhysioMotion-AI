# Supabase local development notes

## Boundary and current status

- `config.jsonc` is for the local Supabase stack only. It points local auth redirects at the project dev URL (`127.0.0.1:3107`) and disables automatic Data API table exposure.
- `migrations/20261217212651_foundation.sql` is an un-applied local schema proposal. No hosted database changes have been made.
- Hosted MCP access is read-only. Do not use a remote target with `db push`, `migration up`, or other write commands.
- The current environment has Supabase CLI `3.7.0`, but Docker/psql are absent, so `supabase start`, `supabase db reset`, and `supabase test db` are not currently available.

## Validation performed

`npm run db:validate` runs the migrations against a disposable in-memory PostgreSQL 17-compatible PGlite database. It creates minimal test roles and a mock `auth.users`/`auth.uid()` interface, checks that every public table has RLS, and exercises public-read, owner-isolation, quiz answer-key, assistant-message, and content-admin boundaries. It does not emulate Supabase Auth, PostgREST, Storage, or all managed extensions.

When Docker becomes available, use the official CLI workflow from the project root:

```bash
npx supabase start
npx supabase db reset
npx supabase test db
```

First create pgTAP coverage for each user-owned table and verify anon/student/admin allow/deny cases. Resolve all local failures before requesting any hosted write access.

## Migration review points

- Every `public` table has RLS enabled.
- Client privileges are explicitly revoked and only narrowly granted back.
- Public content policies expose only published records; user-specific records are owner-scoped.
- The `user_roles` table has no client write grant. Role assignments require trusted provisioning.
- Correct quiz answer keys are separate from public quiz question records.
- AI messages submitted by clients are restricted to the `user` role; server/service writes must remain server-only.
- No sample movement data is seeded; content and ROM remain empty until sourced and reviewed.
