# PhysioMotion AI — Project Status

_Last updated: 2026-12-18_

## Current checkpoint

Phase 1 foundation and a working local learning slice are implemented. The dedicated private GitHub repository exists and `main` is pushed. A first local Supabase schema migration is prepared and validated against disposable PostgreSQL-in-WASM (PGlite), but has **not** been applied to local Supabase or the hosted project. A Vercel project exists, but it has no deployments. No production deployment or paid service is enabled.

## Verified environment

- Node.js `v26.15.0`, npm `11.21.3`.
- Git root: this project directory; local branch: `main`; remote: private `sandii087/PhysioMotion-AI`.
- GitHub repository latest pushed commit: `024d793` (`chore: keep Vercel environment files private`).
- Vercel Hobby project `physiomotion-ai` exists with Next.js framework preset and Node.js `26.x`. No deployment exists.
- Vercel cannot connect the project to GitHub yet: `vercel git connect` reports a missing GitHub **Login Connection** on the Vercel account.
- Vercel CLI refuses a Preview deployment because its policy makes a project's first deployment Production, and explicitly requires user approval before that Production deployment. No deployment was made.
- Supabase MCP can inspect the configured project; public schema is empty and MCP remains read-only. Remote PostgreSQL version is 17.
- Supabase CLI `3.7.0` is invoked through `npx`; Docker and `psql` are not installed, so a full local Supabase stack is not currently available.
- A local `.env.local` exists and is Git-ignored; it was not read or included. Application code does not currently call runtime integrations.
- CortexOne Rival public site is reachable. Its public shell/sitemap show Studio/Build, My Tools, Marketplace, Learn and marketplace categories for agents, tools, workflows. Developer API/auth documentation was not publicly retrievable; integration remains pending.

## Progress by phase

| Phase | Status | Notes |
|---|---|---|
| 1. Foundation | Initial slice complete | Next.js App Router, TypeScript, Tailwind, responsive shell, light/dark theme, landing/dashboard, searchable library, movement detail pages, local draft data, and an orbitable conceptual R3F viewer. |
| 2. Database/auth | Schema draft prepared | One local migration covers 27 public tables, least-privilege grants, RLS, and admin roles; PGlite checks SQL and access boundaries. Supabase Auth UI/client is not implemented. Hosted schema remains untouched. |
| 3. Knowledge base | Early draft only | 8 local vocabulary records, all marked draft; **0 source-verified/published records** and no imports. |
| 4. 3D engine | Concept prototype | Orbit/zoom, view toggle, playback, scrub, speed, fullscreen. Procedural geometry only; **0 reviewed or clinically validated animations/assets**. |
| 5. AI agent | Not started | No runtime provider integration is wired. Copilot is development-only. Rival contract and access details remain to be verified. |
| 6. Student tools | Partial | Movement exploration works locally; bookmarks, quiz, flashcards, planner and analytics are not connected/available. |
| 7. Administration/security | Schema baseline only | RLS design exists in the local migration; no deployed admin application or hosted tests. |
| 8. Testing/optimization | Initial checks pass | Latest results are recorded in `TEST_REPORT.md`; full Supabase/production integration remains untested. |
| 9. Deployment | Blocked before first deploy | Vercel project exists, but Preview is blocked because Vercel requires the first deployment to be Production. GitHub auto-deploy also needs a Vercel GitHub Login Connection. No deployment was made. |

## Factual baseline

- Local starter vocabulary: **8 draft terms**.
- Source-verified/published movement records: **0**.
- Movement-specific reviewed animations: **0**.
- Conceptual R3F viewer: **1**, explicitly not anatomical validation.
- AI provider/Rival integrations tested: **0**.
- Hosted database migrations applied: **0**.
- Vercel deployments: **0**.

## Remaining integration requirements

- **Vercel release decision:** the Vercel CLI reports it cannot create a Preview deployment until the project has its first deployment, and the first deployment is Production. This codebase is a clearly labeled but incomplete prototype, not the finished product. GitHub auto-deploy also needs the owner to connect GitHub under Vercel **Settings → Authentication**. No production deploy was attempted after the platform required explicit approval.
- **CortexOne Rival:** obtain the account-authorized official developer contract (API/SDK/MCP or hosted-agent integration), auth/scopes, tool registration/runtime details, usage/data terms, and provide any secret directly via secure environment configuration. See `RIVAL_INTEGRATION.md`.
- **Supabase local DB:** Docker is needed to run the full Supabase CLI stack and pgTAP suite. The hosted MCP has read-only access; a database-write permission/credential is required before hosted application of the reviewed migration.
- **Content/clinical review:** verify licenses and sources and obtain qualified anatomical review before publishing movement guidance or animations.

## Next steps

1. Continue implementing the core student learning workflows and real integrations without claiming incomplete features are live.
2. Link GitHub under Vercel account authentication settings if automatic Preview deployments are desired.
3. Decide whether to deploy the incomplete prototype as the project's initial Production deployment, or wait until the product meets production-readiness requirements. The Vercel CLI will not create the requested initial Preview deployment under the current project.
4. Run a local Supabase stack once Docker is available; review pgTAP tests before any hosted write.
5. Verify Rival developer docs and configure a server-only adapter only after the actual contract and credentials are available.
