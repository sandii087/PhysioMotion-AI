# PhysioMotion AI — Project Status

_Last updated: 2026-12-18_

## Current checkpoint

Phase 1 foundation and a working local learning slice are implemented. The repository remains isolated under `~/AI-Agent-Lab/PhysioMotion-AI`; it has no remote yet. A first local Supabase schema migration is prepared and validated against disposable PostgreSQL-in-WASM (PGlite), but has **not** been applied to local Supabase or the hosted project. No production deployment or paid service is enabled.

## Verified environment

- Node.js `v26.15.0`, npm `11.21.3`.
- Git root: this project directory; local branch: `main`.
- GitHub and Vercel CLIs are authenticated; dedicated remote repo and Vercel project not yet created.
- Supabase MCP can inspect the configured project; public schema is empty and MCP remains read-only. Remote PostgreSQL version is 17.
- A local `.env.local` file exists and is Git-ignored; it was not read or included. Application code does not currently call runtime integrations.
- Supabase CLI `3.7.0` is invoked through `npx`; Docker and `psql` are not installed, so a full local Supabase stack is not currently available.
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
| 8. Testing/optimization | In progress | Unit, browser, accessibility, migration and build checks are in `TEST_REPORT.md`. |
| 9. Deployment | Not started | No GitHub remote, Vercel project, preview, or public deployment. |

## Factual baseline

- Local starter vocabulary: **8 draft terms**.
- Source-verified/published movement records: **0**.
- Movement-specific reviewed animations: **0**.
- Conceptual R3F viewer: **1**, explicitly not anatomical validation.
- AI provider/Rival integrations tested: **0**.
- Hosted database migrations applied: **0**.
- Public/preview deployments: **0**.

## Remaining integration requirements

- **CortexOne Rival:** obtain the account-authorized official developer contract (API/SDK/MCP or hosted-agent integration), auth/scopes, tool registration/runtime details, usage/data terms, and provide any secret directly via secure environment configuration. See `RIVAL_INTEGRATION.md`.
- **Supabase local DB:** Docker is needed to run the full Supabase CLI stack and pgTAP suite. The hosted MCP has read-only access; a database-write permission/credential is required before hosted application of the reviewed migration.
- **GitHub/Vercel:** create and connect only the project-specific private repository and Vercel project; preview deployment is the next infrastructure step after final checks.
- **Content/clinical review:** verify licenses and sources and obtain qualified anatomical review before publishing movement guidance or animations.

## Next steps

1. Finish and record the complete lint/type/unit/e2e/accessibility/database/build checks.
2. Create and push a dedicated private GitHub repository; create a Vercel project and preview deployment, never production until product and security readiness criteria are met.
3. Run a local Supabase stack once Docker is available; review pgTAP tests before any hosted write.
4. Verify Rival developer docs and configure a server-only adapter only after the actual contract and credentials are available.
5. Source-check a small foundational movement set and expand iteratively, maintaining license and review states.
